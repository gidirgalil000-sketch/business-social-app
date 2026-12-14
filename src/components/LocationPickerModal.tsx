import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  MapPin,
  Search,
  X,
  Navigation,
  Crown,
  Clock,
  Check,
  Loader2,
  AlertCircle,
  Compass,
} from 'lucide-react';
import { UserProfile } from '../types/app';
import {
  CountryLocationMeta,
  CUSTOM_LOCATION_COOLDOWN_MS,
  MAP_PRESET_CITIES,
  MapPresetCity,
  ResolvedLocationDetails,
  clampLatLng,
  findNearestPresetCity,
  formatCooldownClock,
  formatCooldownRemainingArabic,
  forwardGeocodeLocation,
  getFallbackCityCoordinates,
  isValidCoordinates,
  resolveCountryMeta,
  resolvePresetCityDetails,
  reverseGeocodeCoordinates,
} from '../utils/geolocation';
import { CustomLocationUpdateResult } from '../services/firebaseService';
import { useRegisterBackHandler } from '../utils/backNavigation';
import { useI18n } from '../i18n';

interface LocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  isSyncingLocation?: boolean;
  onConfirmLocation: (coords: {
    latitude: number;
    longitude: number;
    city?: string;
    countryCode?: string;
    countryNameAr?: string;
    countryFlag?: string;
  }) => Promise<CustomLocationUpdateResult | void>;
  onResetToRealGps: () => Promise<void> | void;
  onOpenVipCarousel: () => void;
}

const QUICK_POPULAR_CITY_NAMES = [
  'الرياض',
  'جدة',
  'دبي',
  'القاهرة',
  'دمشق',
  'بيروت',
  'عمّان',
  'الدوحة',
  'مدينة الكويت',
  'إسطنبول',
];

function createPinkPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'business-leaflet-pink-pin',
    html: `<div style="width:36px;height:36px;border-radius:9999px;background:linear-gradient(135deg,#FB176C,#FB4E36,#FEA804);border:3px solid #ffffff;box-shadow:0 6px 16px rgba(251,23,108,0.45);display:flex;align-items:center;justify-content:center;color:#ffffff;">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="rgba(255,255,255,0.28)" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 34],
  });
}

function getInitialCenterFromUser(user: UserProfile) {
  if (isValidCoordinates(user.latitude, user.longitude)) {
    return clampLatLng(user.latitude!, user.longitude!);
  }
  const fallback = getFallbackCityCoordinates(user.city, user.countryCode);
  return fallback
    ? clampLatLng(fallback.latitude, fallback.longitude)
    : { latitude: 24.7136, longitude: 46.6753 };
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  open,
  onClose,
  currentUser,
  isSyncingLocation = false,
  onConfirmLocation,
  onResetToRealGps,
  onOpenVipCarousel,
}) => {
  useRegisterBackHandler(open, onClose, 52);

  const { t, dir, isRtl } = useI18n();
  const initialSeed = useMemo(() => {
    const center = getInitialCenterFromUser(currentUser);
    const countryMeta = resolveCountryMeta(currentUser.countryCode, currentUser.countryNameAr);
    return {
      center,
      city: currentUser.city || '',
      countryMeta,
    };
  }, [currentUser]);

  const [selectedPin, setSelectedPin] = useState(initialSeed.center);
  const [selectedCityName, setSelectedCityName] = useState<string>(initialSeed.city);
  const [selectedCountryMeta, setSelectedCountryMeta] = useState<CountryLocationMeta | null>(
    initialSeed.countryMeta
  );
  const [resolvingPlaceLabel, setResolvingPlaceLabel] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [searchNotice, setSearchNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resettingGps, setResettingGps] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mapInitError, setMapInitError] = useState(false);

  const wasOpenRef = useRef(false);
  const openSeedRef = useRef(initialSeed);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletMarkerRef = useRef<L.Marker | null>(null);
  const reverseGeoAbortRef = useRef<AbortController | null>(null);
  const reverseGeoSeqRef = useRef(0);
  const pendingReverseGeoRef = useRef<Promise<ResolvedLocationDetails> | null>(null);
  const hasUserModifiedPinRef = useRef(false);
  const isSearchInputPendingRef = useRef(false);

  const moveMapToCoordinates = useCallback((lat: number, lng: number, zoomLevel = 11) => {
    const clamped = clampLatLng(lat, lng);
    setSelectedPin(clamped);
    try {
      if (leafletMarkerRef.current) {
        leafletMarkerRef.current.setLatLng([clamped.latitude, clamped.longitude]);
      }
      if (leafletMapRef.current) {
        leafletMapRef.current.setView([clamped.latitude, clamped.longitude], zoomLevel, {
          animate: true,
        });
      }
    } catch {
      // Non-fatal map pan error
    }
    return clamped;
  }, []);

  const applyResolvedLocationDetails = useCallback(
    (resolved: ResolvedLocationDetails, options?: { panMap?: boolean; zoomLevel?: number }) => {
      const clamped = options?.panMap
        ? moveMapToCoordinates(resolved.latitude, resolved.longitude, options.zoomLevel ?? 11)
        : clampLatLng(resolved.latitude, resolved.longitude);
      if (!options?.panMap) {
        setSelectedPin(clamped);
      }
      if (resolved.city?.trim()) {
        setSelectedCityName(resolved.city.trim().slice(0, 80));
      } else if (resolved.countryNameAr?.trim()) {
        setSelectedCityName(resolved.countryNameAr.trim().slice(0, 80));
      }
      const nextMeta = resolveCountryMeta(resolved.countryCode, resolved.countryNameAr);
      if (nextMeta) {
        setSelectedCountryMeta(nextMeta);
      }
    },
    [moveMapToCoordinates]
  );

  const resolveLocationForCoords = useCallback(
    (lat: number, lng: number) => {
      const clamped = clampLatLng(lat, lng);
      hasUserModifiedPinRef.current = true;
      isSearchInputPendingRef.current = false;
      setSelectedPin(clamped);
      setActionError('');
      setSearchNotice('');

      const nearest = findNearestPresetCity(clamped.latitude, clamped.longitude, 160);
      if (nearest) {
        const presetDetails = resolvePresetCityDetails(nearest.city);
        setSelectedCityName(presetDetails.city || '');
        setSelectedCountryMeta(
          resolveCountryMeta(presetDetails.countryCode, presetDetails.countryNameAr)
        );
      } else {
        setSelectedCityName('');
        setSelectedCountryMeta(null);
      }

      try {
        reverseGeoAbortRef.current?.abort();
      } catch {
        // ignore abort
      }
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      reverseGeoAbortRef.current = controller;
      const seq = ++reverseGeoSeqRef.current;
      setResolvingPlaceLabel(true);

      const lookupPromise = reverseGeocodeCoordinates(clamped.latitude, clamped.longitude, {
        signal: controller?.signal,
        timeoutMs: 3500,
      })
        .then((details) => {
          if (seq === reverseGeoSeqRef.current) {
            if (details.city?.trim()) {
              setSelectedCityName(details.city.trim().slice(0, 80));
            }
            const resolvedMeta = resolveCountryMeta(details.countryCode, details.countryNameAr);
            if (resolvedMeta) {
              setSelectedCountryMeta(resolvedMeta);
            }
          }
          return details;
        })
        .finally(() => {
          if (seq === reverseGeoSeqRef.current) {
            setResolvingPlaceLabel(false);
            pendingReverseGeoRef.current = null;
          }
        });

      pendingReverseGeoRef.current = lookupPromise;
    },
    []
  );

  const resolveLocationForCoordsRef = useRef(resolveLocationForCoords);
  useEffect(() => {
    resolveLocationForCoordsRef.current = resolveLocationForCoords;
  }, [resolveLocationForCoords]);

  const isPaidVip =
    currentUser.vipTier === 'vip' ||
    currentUser.vipTier === 'svip' ||
    currentUser.vipTier === 'ultimate';

  const lastCustomAtMs = currentUser.lastCustomLocationAtMs ?? null;
  const remainingCooldownMs = useMemo(() => {
    if (isPaidVip || !lastCustomAtMs) return 0;
    return Math.max(0, lastCustomAtMs + CUSTOM_LOCATION_COOLDOWN_MS - nowMs);
  }, [isPaidVip, lastCustomAtMs, nowMs]);

  const isCooldownLocked = !isPaidVip && remainingCooldownMs > 0;

  // Reset modal internal state ONLY when transitioning from closed -> open
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      wasOpenRef.current = true;
      const freshSeed = {
        center: getInitialCenterFromUser(currentUser),
        city: currentUser.city || '',
        countryMeta: resolveCountryMeta(currentUser.countryCode, currentUser.countryNameAr),
      };
      openSeedRef.current = freshSeed;
      hasUserModifiedPinRef.current = false;
      isSearchInputPendingRef.current = false;
      pendingReverseGeoRef.current = null;
      reverseGeoSeqRef.current += 1;

      setSelectedPin(freshSeed.center);
      setSelectedCityName(freshSeed.city);
      setSelectedCountryMeta(freshSeed.countryMeta);
      setResolvingPlaceLabel(false);
      setSearchQuery('');
      setSearchNotice('');
      setActionError('');
      setMapInitError(false);
      setNowMs(Date.now());
    } else if (!open && wasOpenRef.current) {
      wasOpenRef.current = false;
    }
  }, [open, currentUser]);

  // Live 1s countdown ticker while cooldown is active
  useEffect(() => {
    if (!open || !isCooldownLocked) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, isCooldownLocked]);

  // Initialize OpenStreetMap Leaflet map strictly once per modal open
  useEffect(() => {
    if (!open) return;
    const container = mapContainerRef.current;
    if (!container) return;

    const startCenter = openSeedRef.current.center;
    let mapInstance: L.Map | null = null;
    let markerInstance: L.Marker | null = null;

    try {
      mapInstance = L.map(container, {
        center: [startCenter.latitude, startCenter.longitude],
        zoom: 11,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        subdomains: ['a', 'b', 'c'],
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(mapInstance);

      markerInstance = L.marker([startCenter.latitude, startCenter.longitude], {
        icon: createPinkPinIcon(),
        draggable: true,
      }).addTo(mapInstance);

      markerInstance.on('dragend', () => {
        if (!markerInstance) return;
        const pos = markerInstance.getLatLng();
        const clamped = clampLatLng(pos.lat, pos.lng);
        resolveLocationForCoordsRef.current(clamped.latitude, clamped.longitude);
      });

      mapInstance.on('click', (e: L.LeafletMouseEvent) => {
        const clamped = clampLatLng(e.latlng.lat, e.latlng.lng);
        if (markerInstance) {
          markerInstance.setLatLng([clamped.latitude, clamped.longitude]);
        }
        resolveLocationForCoordsRef.current(clamped.latitude, clamped.longitude);
      });

      leafletMapRef.current = mapInstance;
      leafletMarkerRef.current = markerInstance;

      const rafId = window.requestAnimationFrame(() => {
        mapInstance?.invalidateSize();
      });
      const resizeTimer = window.setTimeout(() => {
        mapInstance?.invalidateSize();
      }, 220);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(resizeTimer);
        try {
          reverseGeoAbortRef.current?.abort();
        } catch {
          // ignore abort
        }
        try {
          mapInstance?.remove();
        } catch {
          // Ignore Leaflet cleanup errors
        }
        leafletMapRef.current = null;
        leafletMarkerRef.current = null;
      };
    } catch {
      setMapInitError(true);
      return undefined;
    }
  }, [open]);

  const matchingPresetCities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return MAP_PRESET_CITIES.filter(
      (c) =>
        c.nameAr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.countryAr.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [searchQuery]);

  const quickChips = useMemo(
    () => MAP_PRESET_CITIES.filter((c) => QUICK_POPULAR_CITY_NAMES.includes(c.nameAr)),
    []
  );

  const selectCityPreset = useCallback(
    (city: MapPresetCity) => {
      try {
        reverseGeoAbortRef.current?.abort();
      } catch {
        // ignore
      }
      pendingReverseGeoRef.current = null;
      reverseGeoSeqRef.current += 1;
      setResolvingPlaceLabel(false);

      hasUserModifiedPinRef.current = true;
      isSearchInputPendingRef.current = false;

      const details = resolvePresetCityDetails(city);
      applyResolvedLocationDetails(details, { panMap: true, zoomLevel: 11 });
      setSearchNotice('');
      setActionError('');
    },
    [applyResolvedLocationDetails]
  );

  const handleCitySearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw || searchingRemote) return;
    setSearchNotice('');
    setActionError('');

    if (matchingPresetCities.length > 0) {
      selectCityPreset(matchingPresetCities[0]);
      return;
    }

    try {
      reverseGeoAbortRef.current?.abort();
    } catch {
      // ignore
    }
    pendingReverseGeoRef.current = null;
    reverseGeoSeqRef.current += 1;
    setResolvingPlaceLabel(false);

    setSearchingRemote(true);
    try {
      const resolved = await forwardGeocodeLocation(raw, { timeoutMs: 4500 });
      if (resolved) {
        hasUserModifiedPinRef.current = true;
        isSearchInputPendingRef.current = false;
        applyResolvedLocationDetails(resolved, { panMap: true, zoomLevel: 11 });
        return;
      }
      setSearchNotice(
        'لم يتم العثور على المدينة أو الدولة، يمكنك النقر مباشرة على الخريطة لتحديد الموقع.'
      );
    } catch {
      setSearchNotice(
        'تعذّر البحث الإلكتروني حالياً، اختر من القائمة السريعة أو انقر مباشرة على الخريطة.'
      );
    } finally {
      setSearchingRemote(false);
    }
  };

  const handleConfirm = async () => {
    if (submitting || resettingGps) return;
    if (isCooldownLocked) {
      setActionError(
        `لقد استهلكت محاولتك المجانية اليوم. المحاولة المجانية القادمة بعد ${formatCooldownRemainingArabic(
          remainingCooldownMs
        )}.`
      );
      return;
    }
    setActionError('');
    setSubmitting(true);
    try {
      let finalPin = selectedPin;
      let finalCity = selectedCityName.trim();
      let finalCountryMeta = selectedCountryMeta;

      // If user typed a city/country directly and clicked Confirm without tapping Search or a suggestion chip
      if (isSearchInputPendingRef.current && searchQuery.trim()) {
        const raw = searchQuery.trim();
        if (matchingPresetCities.length > 0) {
          const presetDetails = resolvePresetCityDetails(matchingPresetCities[0]);
          applyResolvedLocationDetails(presetDetails, { panMap: true, zoomLevel: 11 });
          finalPin = { latitude: presetDetails.latitude, longitude: presetDetails.longitude };
          finalCity = presetDetails.city || '';
          finalCountryMeta = resolveCountryMeta(
            presetDetails.countryCode,
            presetDetails.countryNameAr
          );
          isSearchInputPendingRef.current = false;
          hasUserModifiedPinRef.current = true;
        } else {
          const searched = await forwardGeocodeLocation(raw, { timeoutMs: 4500 });
          if (!searched) {
            setActionError(
              'لم يتم العثور على المدينة أو الدولة المكتوبة. اختر من الاقتراحات أو حدّد موقعك على الخريطة أولاً.'
            );
            return;
          }
          applyResolvedLocationDetails(searched, { panMap: true, zoomLevel: 11 });
          finalPin = { latitude: searched.latitude, longitude: searched.longitude };
          finalCity = searched.city || raw;
          finalCountryMeta = resolveCountryMeta(searched.countryCode, searched.countryNameAr);
          isSearchInputPendingRef.current = false;
          hasUserModifiedPinRef.current = true;
        }
      } else if (pendingReverseGeoRef.current) {
        // Wait for an in-flight reverse-geocode lookup after dragging/clicking the map pin
        try {
          const resolved = await Promise.race([
            pendingReverseGeoRef.current,
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2600)),
          ]);
          if (resolved) {
            if (resolved.city?.trim()) {
              finalCity = resolved.city.trim().slice(0, 80);
            }
            const meta = resolveCountryMeta(resolved.countryCode, resolved.countryNameAr);
            if (meta) {
              finalCountryMeta = meta;
            }
          }
        } catch {
          // Non-fatal; fallback logic below handles missing city/country
        }
      } else if (hasUserModifiedPinRef.current && (!finalCity || !finalCountryMeta?.countryCode)) {
        const resolved = await reverseGeocodeCoordinates(finalPin.latitude, finalPin.longitude, {
          timeoutMs: 2500,
        });
        if (resolved.city?.trim()) {
          finalCity = resolved.city.trim().slice(0, 80);
        }
        const meta = resolveCountryMeta(resolved.countryCode, resolved.countryNameAr);
        if (meta) {
          finalCountryMeta = meta;
        }
      }

      if (!finalCountryMeta && finalCity) {
        const matchedCity = MAP_PRESET_CITIES.find(
          (c) => c.nameAr === finalCity || c.nameEn.toLowerCase() === finalCity.toLowerCase()
        );
        if (matchedCity) {
          finalCountryMeta = resolveCountryMeta(matchedCity.countryCode, matchedCity.countryAr);
        }
      }

      const res = await onConfirmLocation({
        latitude: finalPin.latitude,
        longitude: finalPin.longitude,
        city: finalCity || undefined,
        countryCode: finalCountryMeta?.countryCode,
        countryNameAr: finalCountryMeta?.countryNameAr,
        countryFlag: finalCountryMeta?.countryFlag,
      });

      if (res && !res.updated) {
        if (res.reason === 'cooldown') {
          setNowMs(Date.now());
          setActionError(
            'تم استهلاك المحاولة المجانية لهذا اليوم. يمكنك الترقية إلى VIP أو SVIP أو Ultimate أو انتظار انتهاء الـ 24 ساعة.'
          );
        } else {
          setActionError(
            'تعذّر حفظ الموقع المختار، يرجى التحقق من الإحداثيات أو المحاولة مرة أخرى.'
          );
        }
        return;
      }

      onClose();
    } catch (err) {
      setActionError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'تعذّر حفظ الموقع المختار حالياً، حاول مرة أخرى.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetGps = async () => {
    if (submitting || resettingGps || isSyncingLocation) return;
    setActionError('');
    setResettingGps(true);
    try {
      await onResetToRealGps();
      onClose();
    } catch (err) {
      setActionError(
        err instanceof Error && err.message.trim()
          ? err.message
          : 'تعذّر العودة إلى الموقع الحقيقي حالياً.'
      );
    } finally {
      setResettingGps(false);
    }
  };

  if (!open) return null;

  const activeTierLabel =
    currentUser.vipTier === 'ultimate'
      ? 'Ultimate VIP'
      : currentUser.vipTier === 'svip'
      ? 'SVIP'
      : 'VIP';

  const selectedLocationDisplay = [
    selectedCityName.trim(),
    selectedCountryMeta?.countryNameAr?.trim() &&
    selectedCountryMeta.countryNameAr.trim() !== selectedCityName.trim()
      ? selectedCountryMeta.countryNameAr.trim()
      : '',
  ]
    .filter(Boolean)
    .join('، ');

  return (
    <div
      dir={dir}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3.5"
      onClick={() => {
        if (!submitting && !resettingGps) onClose();
      }}
    >
      <div
        className="w-full max-w-[400px] bg-white dark:bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Brand Gradient Header */}
        <div className="bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold leading-snug">{t('locationPickerTitle')}</h3>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting || resettingGps}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0 transition-colors"
            aria-label={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 overflow-y-auto space-y-3 flex-1">
          {/* Quota / Subscription Status Banner */}
          {isPaidVip ? (
            <div className="p-2.5 rounded-2xl bg-gradient-to-l from-[#FEA804]/15 to-[#FB176C]/15 border border-amber-400/35 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Crown className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-[11px] font-extrabold text-neutral-800 dark:text-neutral-100 leading-relaxed">
                  عضوية {activeTierLabel} مفعّلة — تغيير الموقع متاح بلا حدود في أي وقت
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white text-[10px] font-extrabold shrink-0">
                غير محدود
              </span>
            </div>
          ) : isCooldownLocked ? (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-[#FB176C]/35 space-y-2">
              <div className="flex items-start gap-2 min-w-0">
                <Clock className="w-4 h-4 text-[#FB176C] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-neutral-900 dark:text-white">
                    تم استهلاك المحاولة المجانية اليوم (مرة واحدة كل 24 ساعة)
                  </p>
                  <p className="text-[11px] font-bold text-[#FB176C] mt-0.5 tabular-nums">
                    الوقت المتبقي للمحاولة المجانية القادمة:{' '}
                    {formatCooldownRemainingArabic(remainingCooldownMs)} (
                    {formatCooldownClock(remainingCooldownMs)})
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                  اشترك في VIP أو SVIP أو Ultimate لفتح التغيير بلا حدود
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVipCarousel();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-xs shrink-0"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>صفحة الاشتراكات</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-2xl bg-[#FB176C]/8 dark:bg-[#FB176C]/14 border border-[#FB176C]/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-[#FB176C] shrink-0" />
                <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200 leading-relaxed">
                  لديك محاولة مجانية متاحة الآن (مرة واحدة كل 24 ساعة · بلا حدود لمشتركي VIP و SVIP و Ultimate)
                </span>
              </div>
            </div>
          )}

          {/* City / Country Search Bar */}
          <form onSubmit={(e) => void handleCitySearchSubmit(e)} className="flex gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className={`w-4 h-4 text-neutral-400 absolute ${isRtl ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  isSearchInputPendingRef.current = val.trim().length > 0;
                  if (searchNotice) setSearchNotice('');
                  if (actionError) setActionError('');
                }}
                placeholder={t('locationSearchPlaceholder')}
                className={`w-full ${isRtl ? 'pr-9 pl-3' : 'pl-9 pr-3'} py-2 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]`}
              />
            </div>
            <button
              type="submit"
              disabled={searchingRemote || !searchQuery.trim()}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-55 text-white text-xs font-extrabold shrink-0 inline-flex items-center gap-1 transition-all leading-snug"
            >
              {searchingRemote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>{t('search')}</span>}
            </button>
          </form>

          {/* Search Suggestions or Quick City Chips */}
          {matchingPresetCities.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {matchingPresetCities.map((city) => (
                <button
                  key={`${city.countryCode}-${city.nameEn}`}
                  type="button"
                  onClick={() => selectCityPreset(city)}
                  className="px-2.5 py-1 rounded-xl bg-[#FB176C]/10 hover:bg-[#FB176C]/20 text-[#FB176C] text-[11px] font-bold transition-colors leading-snug"
                >
                  {isRtl ? `${city.nameAr} · ${city.countryAr}` : `${city.nameEn} · ${city.countryCode}`}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center flex-wrap gap-1.5 pb-0.5">
              {quickChips.map((city) => {
                const isSelected = selectedCityName === city.nameAr;
                return (
                  <button
                    key={`${city.countryCode}-${city.nameEn}`}
                    type="button"
                    onClick={() => selectCityPreset(city)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-colors leading-snug ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white border-[#FB176C]'
                        : 'bg-neutral-50 dark:bg-[#161616] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-[#FB176C]/50'
                    }`}
                  >
                    {isRtl ? city.nameAr : city.nameEn}
                  </button>
                );
              })}
            </div>
          )}

          {searchNotice && (
            <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 px-1">
              {searchNotice}
            </p>
          )}

          {/* Interactive Leaflet + OpenStreetMap Viewport */}
          <div className="relative w-full h-[245px] rounded-2xl overflow-hidden border border-[#FB176C]/30 bg-rose-50/40 dark:bg-[#161616]">
            {mapInitError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-2">
                <MapPin className="w-7 h-7 text-[#FB176C]" />
                <p className="text-xs font-bold text-neutral-700 dark:text-neutral-200">
                  تعذّر عرض الخريطة التفاعلية حالياً، يمكنك اختيار مدينتك من القائمة السريعة أو البحث أعلاه.
                </p>
              </div>
            ) : (
              <div
                ref={mapContainerRef}
                dir="ltr"
                className="w-full h-full z-0"
              />
            )}

            {/* Helper Badge */}
            <div className="absolute top-2.5 right-2.5 z-[400] px-2.5 py-1 rounded-xl bg-white/92 dark:bg-neutral-900/90 backdrop-blur-xs text-[10px] font-bold text-neutral-700 dark:text-neutral-200 shadow-xs pointer-events-none">
              انقر على الخريطة أو اسحب الدبوس لتحديد الموقع
            </div>

            {/* Focus Pin Button */}
            {!mapInitError && (
              <button
                type="button"
                onClick={() =>
                  moveMapToCoordinates(selectedPin.latitude, selectedPin.longitude, 11)
                }
                className="absolute bottom-7 right-2.5 z-[400] px-2.5 py-1 rounded-lg bg-white/92 dark:bg-neutral-900/90 text-[10px] font-bold text-[#FB176C] shadow-xs border border-[#FB176C]/25 hover:bg-white"
              >
                تركيز على الدبوس
              </button>
            )}
          </div>

          {/* Selected Pin Coordinates Summary */}
          <div className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#FB176C] shrink-0" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 truncate">
                {selectedLocationDisplay
                  ? `الموقع المختار: ${selectedLocationDisplay}`
                  : resolvingPlaceLabel
                  ? 'جاري تحديد المدينة والدولة...'
                  : 'موقع مخصص على الخريطة'}
              </span>
              {resolvingPlaceLabel && selectedLocationDisplay && (
                <Loader2 className="w-3 h-3 animate-spin text-[#FB176C] shrink-0" />
              )}
            </div>
            <span
              dir="ltr"
              className="text-[10px] font-semibold text-neutral-400 tabular-nums shrink-0"
            >
              {selectedPin.latitude.toFixed(4)}, {selectedPin.longitude.toFixed(4)}
            </span>
          </div>

          {actionError && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{actionError}</span>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="p-3.5 pt-2.5 border-t border-neutral-100 dark:border-neutral-800 space-y-2 shrink-0 bg-white dark:bg-[#1E1E1E]">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={submitting || resettingGps || isCooldownLocked}
              onClick={() => void handleConfirm()}
              className="flex-1 py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all leading-snug"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Check className="w-4 h-4 shrink-0" />
              )}
              <span>
                {submitting ? t('saving') : t('locationConfirmBtn')}
              </span>
            </button>
            <button
              type="button"
              disabled={submitting || resettingGps}
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors leading-snug"
            >
              {t('cancel')}
            </button>
          </div>

          <button
            type="button"
            disabled={submitting || resettingGps || isSyncingLocation}
            onClick={() => void handleResetGps()}
            className="w-full py-2.5 px-3 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 leading-snug"
          >
            {resettingGps || isSyncingLocation ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <Navigation className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{t('locationResetGpsBtn')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
