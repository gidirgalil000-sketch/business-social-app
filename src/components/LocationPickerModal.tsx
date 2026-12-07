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
  CUSTOM_LOCATION_COOLDOWN_MS,
  MAP_PRESET_CITIES,
  MapPresetCity,
  calculateHaversineDistanceKm,
  clampLatLng,
  formatCooldownClock,
  formatCooldownRemainingArabic,
  getFallbackCityCoordinates,
  isValidCoordinates,
} from '../utils/geolocation';
import { CustomLocationUpdateResult } from '../services/firebaseService';
import { useRegisterBackHandler } from '../utils/backNavigation';

interface LocationPickerModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  isSyncingLocation?: boolean;
  onConfirmLocation: (coords: {
    latitude: number;
    longitude: number;
    city?: string;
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
    html: `<div style="width:36px;height:36px;border-radius:9999px;background:#FF6B8B;border:3px solid #ffffff;box-shadow:0 6px 16px rgba(255,107,139,0.52);display:flex;align-items:center;justify-content:center;color:#ffffff;">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="rgba(255,255,255,0.28)" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
    </div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 34],
  });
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

  const initialCenter = useMemo(() => {
    if (isValidCoordinates(currentUser.latitude, currentUser.longitude)) {
      return clampLatLng(currentUser.latitude!, currentUser.longitude!);
    }
    const fallback = getFallbackCityCoordinates(currentUser.city, currentUser.countryCode);
    return fallback
      ? clampLatLng(fallback.latitude, fallback.longitude)
      : { latitude: 24.7136, longitude: 46.6753 };
  }, [currentUser.latitude, currentUser.longitude, currentUser.city, currentUser.countryCode]);

  const [selectedPin, setSelectedPin] = useState(initialCenter);
  const [selectedCityName, setSelectedCityName] = useState<string>(currentUser.city || '');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [searchNotice, setSearchNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resettingGps, setResettingGps] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mapInitError, setMapInitError] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletMarkerRef = useRef<L.Marker | null>(null);
  const reverseGeoAbortRef = useRef<AbortController | null>(null);

  const resolveCityLabelForCoords = useCallback(async (lat: number, lng: number) => {
    // Immediate nearest preset fallback so city label is never blanked
    let nearestName = '';
    let minDist = Infinity;
    for (const c of MAP_PRESET_CITIES) {
      const d = calculateHaversineDistanceKm(lat, lng, c.latitude, c.longitude);
      if (d < minDist) {
        minDist = d;
        nearestName = c.nameAr;
      }
    }
    if (nearestName && minDist <= 250) {
      setSelectedCityName(nearestName);
    }

    try {
      reverseGeoAbortRef.current?.abort();
    } catch {
      // ignore abort
    }
    const controller = new AbortController();
    reverseGeoAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}&zoom=10&accept-language=ar`,
        { signal: controller.signal }
      );
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        address?: {
          city?: string;
          town?: string;
          village?: string;
          state?: string;
          country?: string;
        };
      };
      const resolved =
        data.address?.city ||
        data.address?.town ||
        data.address?.village ||
        data.address?.state ||
        data.address?.country ||
        '';
      if (resolved.trim()) {
        setSelectedCityName(resolved.trim().slice(0, 80));
      }
    } catch {
      // Keep nearest fallback silently on network/abort errors
    } finally {
      window.clearTimeout(timeoutId);
    }
  }, []);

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

  // Reset modal internal state cleanly when opened
  useEffect(() => {
    if (!open) return;
    setSelectedPin(initialCenter);
    setSelectedCityName(currentUser.city || '');
    setSearchQuery('');
    setSearchNotice('');
    setActionError('');
    setMapInitError(false);
    setNowMs(Date.now());
  }, [open, initialCenter, currentUser.city]);

  // Live 1s countdown ticker while cooldown is active
  useEffect(() => {
    if (!open || !isCooldownLocked) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, isCooldownLocked]);

  // Initialize free OpenStreetMap Leaflet map safely when modal opens
  useEffect(() => {
    if (!open) return;
    const container = mapContainerRef.current;
    if (!container) return;

    let mapInstance: L.Map | null = null;
    let markerInstance: L.Marker | null = null;

    try {
      mapInstance = L.map(container, {
        center: [initialCenter.latitude, initialCenter.longitude],
        zoom: 11,
        zoomControl: true,
        attributionControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        subdomains: ['a', 'b', 'c'],
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(mapInstance);

      markerInstance = L.marker([initialCenter.latitude, initialCenter.longitude], {
        icon: createPinkPinIcon(),
        draggable: true,
      }).addTo(mapInstance);

      markerInstance.on('dragend', () => {
        if (!markerInstance) return;
        const pos = markerInstance.getLatLng();
        const clamped = clampLatLng(pos.lat, pos.lng);
        setSelectedPin(clamped);
        setActionError('');
        setSearchNotice('');
        void resolveCityLabelForCoords(clamped.latitude, clamped.longitude);
      });

      mapInstance.on('click', (e: L.LeafletMouseEvent) => {
        const clamped = clampLatLng(e.latlng.lat, e.latlng.lng);
        if (markerInstance) {
          markerInstance.setLatLng([clamped.latitude, clamped.longitude]);
        }
        setSelectedPin(clamped);
        setActionError('');
        setSearchNotice('');
        void resolveCityLabelForCoords(clamped.latitude, clamped.longitude);
      });

      leafletMapRef.current = mapInstance;
      leafletMarkerRef.current = markerInstance;

      // Ensure proper sizing once modal finishes opening animation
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
  }, [open, initialCenter.latitude, initialCenter.longitude, resolveCityLabelForCoords]);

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
  }, []);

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
      moveMapToCoordinates(city.latitude, city.longitude, 11);
      setSelectedCityName(city.nameAr);
      setSearchNotice('');
      setActionError('');
    },
    [moveMapToCoordinates]
  );

  const handleCitySearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;
    setSearchNotice('');
    setActionError('');

    if (matchingPresetCities.length > 0) {
      selectCityPreset(matchingPresetCities[0]);
      return;
    }

    setSearchingRemote(true);
    let timeoutId: number | null = null;
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      if (controller) {
        timeoutId = window.setTimeout(() => controller.abort(), 3500);
      }
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=ar&q=${encodeURIComponent(
          raw
        )}`,
        controller ? { signal: controller.signal } : undefined
      );
      if (!res.ok) {
        throw new Error('search_failed');
      }
      const data = (await res.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
        name?: string;
      }>;
      if (Array.isArray(data) && data.length > 0) {
        const parsedLat = Number(data[0].lat);
        const parsedLng = Number(data[0].lon);
        if (isValidCoordinates(parsedLat, parsedLng)) {
          const resolvedName = (
            data[0].name ||
            data[0].display_name?.split(',')[0] ||
            raw
          ).trim();
          moveMapToCoordinates(parsedLat, parsedLng, 11);
          setSelectedCityName(resolvedName);
          return;
        }
      }
      setSearchNotice(
        'لم يتم العثور على المدينة أو الدولة، يمكنك النقر مباشرة على الخريطة لتحديد الموقع.'
      );
    } catch {
      setSearchNotice(
        'تعذّر البحث الإلكتروني حالياً، اختر من القائمة السريعة أو انقر مباشرة على الخريطة.'
      );
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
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
      const res = await onConfirmLocation({
        latitude: selectedPin.latitude,
        longitude: selectedPin.longitude,
        city: selectedCityName.trim() || undefined,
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3.5"
      onClick={() => {
        if (!submitting && !resettingGps) onClose();
      }}
    >
      <div
        className="w-full max-w-[400px] bg-white dark:bg-[#1E1E1E] rounded-3xl overflow-hidden shadow-2xl max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pink Header */}
        <div className="bg-[#FF6B8B] text-white px-4 py-3.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">تغيير الموقع الجغرافي على الخريطة</h3>
              <p className="text-[11px] text-white/85 truncate">
                خريطة OpenStreetMap المجانية · انقر لتحديد أي موقع
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={submitting || resettingGps}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center shrink-0 transition-colors"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 overflow-y-auto space-y-3 flex-1">
          {/* Quota / Subscription Status Banner */}
          {isPaidVip ? (
            <div className="p-2.5 rounded-2xl bg-gradient-to-l from-amber-500/15 to-[#FF6B8B]/15 border border-amber-400/35 flex items-center justify-between gap-2">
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
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-[#FF6B8B]/35 space-y-2">
              <div className="flex items-start gap-2 min-w-0">
                <Clock className="w-4 h-4 text-[#FF6B8B] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-neutral-900 dark:text-white">
                    تم استهلاك المحاولة المجانية اليوم (مرة واحدة كل 24 ساعة)
                  </p>
                  <p className="text-[11px] font-bold text-[#FF6B8B] mt-0.5 tabular-nums">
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
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-l from-[#FF6B8B] to-amber-500 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-xs shrink-0"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>صفحة الاشتراكات</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-2.5 rounded-2xl bg-[#FF6B8B]/8 dark:bg-[#FF6B8B]/14 border border-[#FF6B8B]/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-[#FF6B8B] shrink-0" />
                <span className="text-[11px] font-bold text-neutral-700 dark:text-neutral-200 leading-relaxed">
                  لديك محاولة مجانية متاحة الآن (مرة واحدة كل 24 ساعة · بلا حدود لمشتركي VIP و SVIP و Ultimate)
                </span>
              </div>
            </div>
          )}

          {/* City / Country Search Bar */}
          <form onSubmit={(e) => void handleCitySearchSubmit(e)} className="flex gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (searchNotice) setSearchNotice('');
                }}
                placeholder="ابحث عن اسم المدينة أو الدولة (الرياض، دبي، السعودية، مصر...)"
                className="w-full pr-9 pl-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white focus:outline-none focus:border-[#FF6B8B]"
              />
            </div>
            <button
              type="submit"
              disabled={searchingRemote || !searchQuery.trim()}
              className="px-3.5 py-2 rounded-xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-55 text-white text-xs font-extrabold shrink-0 inline-flex items-center gap-1 transition-colors"
            >
              {searchingRemote ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>بحث</span>}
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
                  className="px-2.5 py-1 rounded-xl bg-[#FF6B8B]/10 hover:bg-[#FF6B8B]/20 text-[#FF6B8B] text-[11px] font-bold transition-colors"
                >
                  {city.nameAr} · {city.countryAr}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
              {quickChips.map((city) => {
                const isSelected = selectedCityName === city.nameAr;
                return (
                  <button
                    key={`${city.countryCode}-${city.nameEn}`}
                    type="button"
                    onClick={() => selectCityPreset(city)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                      isSelected
                        ? 'bg-[#FF6B8B] text-white border-[#FF6B8B]'
                        : 'bg-neutral-50 dark:bg-[#161616] text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-[#FF6B8B]/50'
                    }`}
                  >
                    {city.nameAr}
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
          <div className="relative w-full h-[245px] rounded-2xl overflow-hidden border border-[#FF6B8B]/30 bg-rose-50/40 dark:bg-[#161616]">
            {mapInitError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center gap-2">
                <MapPin className="w-7 h-7 text-[#FF6B8B]" />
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
                className="absolute bottom-7 right-2.5 z-[400] px-2.5 py-1 rounded-lg bg-white/92 dark:bg-neutral-900/90 text-[10px] font-bold text-[#FF6B8B] shadow-xs border border-[#FF6B8B]/25 hover:bg-white"
              >
                تركيز على الدبوس
              </button>
            )}
          </div>

          {/* Selected Pin Coordinates Summary */}
          <div className="px-3 py-2 rounded-xl bg-neutral-50 dark:bg-[#141414] border border-neutral-100 dark:border-neutral-800 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#FF6B8B] shrink-0" />
              <span className="font-bold text-neutral-800 dark:text-neutral-100 truncate">
                {selectedCityName
                  ? `الموقع المختار: ${selectedCityName}`
                  : 'موقع مخصص على الخريطة'}
              </span>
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
              className="flex-1 py-2.5 rounded-2xl bg-[#FF6B8B] hover:bg-[#F55579] disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>
                {isCooldownLocked ? 'تغيير الموقع مقفول مؤقتاً' : 'تأكيد الموقع'}
              </span>
            </button>
            <button
              type="button"
              disabled={submitting || resettingGps}
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors"
            >
              إلغاء
            </button>
          </div>

          <button
            type="button"
            disabled={submitting || resettingGps || isSyncingLocation}
            onClick={() => void handleResetGps()}
            className="w-full py-2.5 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/15 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
          >
            {resettingGps || isSyncingLocation ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Navigation className="w-3.5 h-3.5" />
            )}
            <span>العودة لموقعي الحقيقي (GPS) — مجاني دائماً</span>
          </button>
        </div>
      </div>
    </div>
  );
};
