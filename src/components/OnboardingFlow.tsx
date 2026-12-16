import React, { useState, useMemo, useEffect } from 'react';
import { CountryItem, Gender, UserProfile } from '../types/app';
import { COUNTRIES } from '../data/mockData';
import { LegalDocKind, LegalDocModal } from './SharedModals';
import { CountryFlag } from './CountryFlag';
import { useI18n } from '../i18n/index.tsx';
import { useRegisterBackHandler } from '../utils/backNavigation';
import appBrandIcon from '../../assets/icon-only.png';
import {
  captureReferralFromUrl,
  createUserProfileInFirestore,
  fetchUserProfile,
  formatFirebaseErrorSummary,
  getFirebaseAuthErrorMessage,
  redeemReferralCodeInFirestore,
  ReferralRedeemResult,
  signInWithEmail,
  signInWithGooglePopup,
  signOutFirebase,
  signUpWithEmail,
  verifyReferralCodeInFirestore,
  sendPasswordResetEmailInFirebaseAuth,
} from '../services/firebaseService';
import {
  auth,
  getRememberMePreference,
  getRememberedEmail,
  setRememberMePreference,
} from '../firebase';
import {
  Mail,
  Lock,
  Search,
  ChevronDown,
  Check,
  Calendar,
  AlertCircle,
  ArrowRight,
  UserCheck,
  Loader2,
  Gift,
  X,
  KeyRound,
} from 'lucide-react';

export interface PendingFirebaseAuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: 'email' | 'google';
}

interface OnboardingFlowProps {
  pendingFirebaseUser?: PendingFirebaseAuthUser | null;
  onComplete: (
    user: UserProfile,
    isNewAccount: boolean,
    options?: {
      isDemo?: boolean;
      firebaseUid?: string;
      initialPointsBalance?: number;
      referralAwarded?: boolean;
      inviterName?: string;
      referralReason?: ReferralRedeemResult['reason'];
    }
  ) => void;
}

function calculateAge(dobStr: string): number {
  if (!dobStr) return 0;
  const dob = new Date(dobStr);
  if (isNaN(dob.getTime())) return 0;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

function calculateZodiac(dobStr: string): string {
  const date = new Date(dobStr);
  if (isNaN(date.getTime())) return 'الميزان';
  const month = date.getMonth() + 1;
  const day = date.getDate();
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) return 'الحمل';
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) return 'الثور';
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) return 'الجوزاء';
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) return 'السرطان';
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) return 'الأسد';
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) return 'العذراء';
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) return 'الميزان';
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) return 'العقرب';
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) return 'القوس';
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) return 'الجدي';
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) return 'الدلو';
  return 'الحوت';
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({
  pendingFirebaseUser,
  onComplete,
}) => {
  const { t, isRtl } = useI18n();
  const initialCapturedReferral = useMemo(() => captureReferralFromUrl(), []);
  const [step, setStep] = useState<'auth' | 'gate'>(pendingFirebaseUser ? 'gate' : 'auth');
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    initialCapturedReferral ? 'register' : 'login'
  );
  const [rememberMe, setRememberMe] = useState<boolean>(() => getRememberMePreference());
  const [email, setEmail] = useState(
    () => pendingFirebaseUser?.email || (getRememberMePreference() ? getRememberedEmail() : '')
  );
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(pendingFirebaseUser?.displayName || '');
  const [authedUser, setAuthedUser] = useState<PendingFirebaseAuthUser | null>(
    pendingFirebaseUser || null
  );
  const [isLoading, setIsLoading] = useState(false);

  // Step 2: Mandatory Country, 18+ DOB & Legal
  const [selectedCountry, setSelectedCountry] = useState<CountryItem>(COUNTRIES[0]);
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [dob, setDob] = useState('1999-05-15');
  const [gender, setGender] = useState<Gender>('male');
  const [inviteCode, setInviteCode] = useState<string>(initialCapturedReferral);
  const [referralVerifyState, setReferralVerifyState] = useState<
    'idle' | 'checking' | 'valid' | 'invalid' | 'self'
  >('idle');
  const [verifiedInviterName, setVerifiedInviterName] = useState<string>('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocKind | null>(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  useRegisterBackHandler(activeLegalDoc !== null, () => setActiveLegalDoc(null), 65);
  useRegisterBackHandler(forgotModalOpen && !sendingReset, () => setForgotModalOpen(false), 64);
  useRegisterBackHandler(showCountryPicker, () => setShowCountryPicker(false), 63);

  useEffect(() => {
    if (pendingFirebaseUser) {
      setAuthedUser(pendingFirebaseUser);
      setEmail(pendingFirebaseUser.email);
      setDisplayName((prev) => prev || pendingFirebaseUser.displayName);
      setStep('gate');
    }
  }, [pendingFirebaseUser]);

  useEffect(() => {
    if (step !== 'gate' || !authedUser?.uid) {
      return;
    }
    const clean = inviteCode.trim();
    if (!clean) {
      setReferralVerifyState('idle');
      setVerifiedInviterName('');
      return;
    }
    let cancelled = false;
    setReferralVerifyState('checking');
    const timer = window.setTimeout(() => {
      void verifyReferralCodeInFirestore(authedUser.uid, clean).then((res) => {
        if (cancelled) return;
        if (res.valid) {
          setReferralVerifyState('valid');
          setVerifiedInviterName(res.inviterName || '');
        } else if (res.reason === 'self') {
          setReferralVerifyState('self');
          setVerifiedInviterName('');
        } else {
          setReferralVerifyState('invalid');
          setVerifiedInviterName('');
        }
      });
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [step, authedUser?.uid, inviteCode]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return COUNTRIES;
    return COUNTRIES.filter(
      (c) =>
        c.nameAr.includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password.trim()) {
      setErrorMsg(t('onboardingErrMissingCreds'));
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t('onboardingErrMinPassword'));
      return;
    }

    setIsLoading(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      // If user backed out of Step 2 with same email, reuse signed-in user
      let fbUser =
        auth.currentUser && auth.currentUser.email?.toLowerCase() === normalizedEmail
          ? auth.currentUser
          : null;

      if (!fbUser) {
        if (auth.currentUser) {
          await signOutFirebase().catch(() => {});
        }
        setRememberMePreference(rememberMe, email.trim());
        fbUser =
          authMode === 'login'
            ? await signInWithEmail(email, password, rememberMe)
            : await signUpWithEmail(email, password, rememberMe);
      } else {
        setRememberMePreference(rememberMe, email.trim());
      }

      const existingProfile = await fetchUserProfile(fbUser.uid);
      if (existingProfile) {
        onComplete(existingProfile.user, false, {
          firebaseUid: fbUser.uid,
          initialPointsBalance: existingProfile.pointsBalance,
        });
        return;
      }

      setAuthedUser({
        uid: fbUser.uid,
        email: fbUser.email || email.trim(),
        displayName: displayName.trim() || fbUser.displayName || '',
        photoURL: fbUser.photoURL || undefined,
        provider: 'email',
      });
      setStep('gate');
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setIsLoading(true);
    try {
      const fbUser = await signInWithGooglePopup(rememberMe);
      setRememberMePreference(rememberMe, fbUser.email || undefined);
      const existingProfile = await fetchUserProfile(fbUser.uid);
      if (existingProfile) {
        onComplete(existingProfile.user, false, {
          firebaseUid: fbUser.uid,
          initialPointsBalance: existingProfile.pointsBalance,
        });
        return;
      }

      const googleName = fbUser.displayName || '';
      const googleEmail = fbUser.email || '';
      setDisplayName((prev) => prev || googleName);
      setEmail(googleEmail);
      setAuthedUser({
        uid: fbUser.uid,
        email: googleEmail,
        displayName: googleName,
        photoURL: fbUser.photoURL || undefined,
        provider: 'google',
      });
      setStep('gate');
    } catch (err) {
      setErrorMsg(getFirebaseAuthErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const openForgotModal = () => {
    setResetEmail(email.trim());
    setResetError('');
    setResetSuccess('');
    setForgotModalOpen(true);
  };

  const handleSendResetEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sendingReset) return;
    setResetError('');
    setResetSuccess('');

    const cleanEmail = resetEmail.trim();
    if (!cleanEmail) {
      setResetError(t('onboardingErrResetEmpty'));
      return;
    }

    setSendingReset(true);
    try {
      await sendPasswordResetEmailInFirebaseAuth(cleanEmail);
      setResetSuccess(t('onboardingResetSentMsg', { email: cleanEmail }));
    } catch (err) {
      const msg =
        err instanceof Error && err.message.trim()
          ? err.message
          : t('onboardingErrResetFallback');
      setResetError(msg);
    } finally {
      setSendingReset(false);
    }
  };

  const handleCompleteGate = async () => {
    setErrorMsg('');
    const age = calculateAge(dob);
    if (!dob || age < 18) {
      setErrorMsg(t('onboardingErrUnder18'));
      return;
    }
    if (!acceptedTerms) {
      setErrorMsg(t('onboardingErrMustAcceptTerms'));
      return;
    }
    if (!authedUser) {
      setErrorMsg(t('onboardingErrMustAuthFirst'));
      setStep('auth');
      return;
    }

    setIsLoading(true);
    try {
      const fallbackName =
        displayName.trim() ||
        authedUser.displayName.trim() ||
        (authedUser.email ? authedUser.email.split('@')[0] : 'مستخدم بزنس');

      const defaultAvatar =
        authedUser.provider === 'google' &&
        authedUser.photoURL &&
        authedUser.photoURL.length <= 500
          ? authedUser.photoURL
          : '';

      const numericId = String(Math.floor(10000000 + Math.random() * 89999999));

      const newUser: UserProfile = {
        id: authedUser.uid,
        numericId,
        name: fallbackName,
        avatar: defaultAvatar,
        frame: 'none',
        gender,
        age,
        countryCode: selectedCountry.code,
        countryFlag: selectedCountry.flag,
        countryNameAr: selectedCountry.nameAr,
        city: '',
        distanceKm: 0,
        distanceLabel: '0km',
        online: true,
        lastActiveMinutes: 0,
        lastActiveLabel: 'على الإنترنت',
        bio: '',
        vipTier: 'none',
        photoVerified: false,
        emailVerified: true,
        socialLinks: [],
        zodiac: calculateZodiac(dob),
        heightCm: 0,
        relationship: '',
        interests: [],
        photos: defaultAvatar ? [defaultAvatar] : [],
        birthDate: dob,
        linkedAccounts: {
          phone: false,
          phoneNumber: '',
          email: authedUser.provider === 'email',
          verifiedEmail: authedUser.provider === 'email' ? authedUser.email : '',
          google: authedUser.provider === 'google',
          facebook: false,
          facebookHandle: '',
          x: false,
          tiktok: false,
          tiktokHandle: '',
        },
      };

      const activeUid = auth.currentUser?.uid || authedUser.uid;
      const savedUser = await createUserProfileInFirestore(
        activeUid,
        authedUser.email,
        { ...newUser, id: activeUid }
      );

      let referralResult: ReferralRedeemResult = { awarded: false };
      if (inviteCode.trim()) {
        referralResult = await redeemReferralCodeInFirestore(savedUser.id, inviteCode.trim());
      }

      const baseWelcomePoints =
        typeof savedUser.pointsBalance === 'number' && savedUser.pointsBalance > 0
          ? savedUser.pointsBalance
          : 100;
      const resolvedStartPoints = referralResult.awarded
        ? (referralResult.newPointsBalance ?? baseWelcomePoints + 50)
        : baseWelcomePoints;

      const finalUser: UserProfile = referralResult.awarded
        ? {
            ...savedUser,
            pointsBalance: resolvedStartPoints,
            invitedBy: referralResult.inviterUid,
            usedInviteCode: referralResult.usedInviteCode,
          }
        : {
            ...savedUser,
            pointsBalance: resolvedStartPoints,
          };

      onComplete(finalUser, true, {
        firebaseUid: activeUid,
        initialPointsBalance: resolvedStartPoints,
        referralAwarded: referralResult.awarded,
        inviterName: referralResult.inviterName,
        referralReason: referralResult.reason,
      });
    } catch (err) {
      const errorCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const techDetail = formatFirebaseErrorSummary(err);
      console.error('[OnboardingFlow] Failed to save new user profile:', {
        errorCode: errorCode || techDetail,
        detail: techDetail,
        uid: authedUser.uid,
        authUid: auth.currentUser?.uid ?? null,
        err,
      });
      setErrorMsg(
        err instanceof Error
          ? `تعذّر حفظ بيانات الحساب في قاعدة البيانات، يرجى المحاولة مرة أخرى. (${techDetail})`
          : 'حدث خطأ غير متوقع.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-gradient-to-br from-[#FB176C] via-[#FB4E36] to-[#FEA804] flex flex-col justify-between pt-safe pb-safe overflow-y-auto">
      {/* Top Brand Header */}
      <div className="px-6 pt-10 pb-6 text-center text-white">
        <div className="w-[84px] h-[84px] mx-auto rounded-3xl overflow-hidden border-2 border-white/85 ring-4 ring-white/20 shadow-[0_14px_34px_rgba(0,0,0,0.22),0_0_24px_rgba(255,255,255,0.24)] mb-3.5">
          <img
            src={appBrandIcon}
            alt={t('appName')}
            className="w-full h-full object-cover select-none"
            draggable={false}
          />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">{t('appName')}</h1>
        <p className="text-xs font-semibold text-white/90 tracking-widest mt-0.5">BUSINESS</p>
        <p className="text-sm text-white/95 mt-2">{t('authTagline')}</p>
      </div>

      {/* Auth / Gate Card */}
      <div className="flex-1 bg-white dark:bg-[#1E1E1E] rounded-t-[32px] px-6 pt-6 pb-8 shadow-2xl">
        {step === 'auth' ? (
          <div>
            {/* Login / Register Toggle */}
            <div className="flex p-1 bg-neutral-100 dark:bg-[#121212] rounded-2xl mb-5">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setAuthMode('login');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2.5 px-2 text-sm font-bold rounded-xl transition-all leading-snug ${
                  authMode === 'login'
                    ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-sm'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {t('loginTab')}
              </button>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setAuthMode('register');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2.5 px-2 text-sm font-bold rounded-xl transition-all leading-snug ${
                  authMode === 'register'
                    ? 'bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] text-white shadow-sm'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {t('registerTab')}
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                    {t('displayNameLabel')}
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={t('displayNamePlaceholder')}
                    disabled={isLoading}
                    className="w-full px-4 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  {t('emailLabel')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    disabled={isLoading}
                    className="w-full pr-10 pl-4 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300">
                    {t('passwordLabel')}
                  </label>
                  {authMode === 'login' && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={openForgotModal}
                      className="text-xs font-extrabold text-[#FB176C] hover:text-[#FB4E36] underline underline-offset-2 transition-colors"
                    >
                      {t('forgotPassword')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full pr-10 pl-4 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
                  />
                </div>
              </div>

              {authMode === 'login' && (
                <label className="flex items-center justify-between gap-2 pt-0.5 cursor-pointer select-none">
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-neutral-600 dark:text-neutral-300">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      disabled={isLoading}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setRememberMe(checked);
                        if (!checked) {
                          setRememberMePreference(false);
                        } else if (email.trim()) {
                          setRememberMePreference(true, email.trim());
                        }
                      }}
                      className="w-4 h-4 rounded accent-[#FB176C] cursor-pointer"
                    />
                    <span>{t('rememberMe')}</span>
                  </span>
                  <span className="text-[11px] text-neutral-400">
                    {t('rememberMeDesc')}
                  </span>
                </label>
              )}

              {authMode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                    {t('inviteCodeOptional')}
                  </label>
                  <div className="relative">
                    <Gift className="w-4 h-4 text-emerald-500 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      dir="ltr"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder={t('inviteCodePlaceholder')}
                      disabled={isLoading}
                      className="w-full pr-10 pl-4 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-start text-neutral-900 dark:text-white focus:outline-none focus:border-emerald-500 tabular-nums"
                    />
                  </div>
                  {inviteCode.trim().length >= 4 && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center">
                        <Check className="w-2.5 h-2.5" strokeWidth={3} />
                      </span>
                      <span>{t('inviteCodeApplied')}</span>
                    </div>
                  )}
                </div>
              )}

              {errorMsg && (
                <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-[#FB176C]/25 transition-all flex items-center justify-center gap-2"
              >
                {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {authMode === 'login'
                    ? t('loginWithEmailBtn')
                    : t('registerWithEmailBtn')}
                </span>
              </button>
            </form>

            <div className="my-4 flex items-center gap-3">
              <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
              <span className="text-xs text-neutral-400">{t('or')}</span>
              <div className="flex-1 h-px bg-neutral-200 dark:bg-neutral-800" />
            </div>

            <button
              type="button"
              disabled={isLoading}
              onClick={handleGoogleSignIn}
              className="w-full py-3 px-3 rounded-2xl bg-white dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-white font-bold text-sm flex items-center justify-center gap-2.5 hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:opacity-60 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.5s.2-1.7.4-2.5L1.6 7C.6 9 0 11.2 0 12.3s.6 3.3 1.6 5.3l3.7-2.8z"
                />
                <path
                  fill="#34A853"
                  d="M12 23.5c3.2 0 6-1.1 8-2.9l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8c1.9 3.9 5.8 6.8 10.4 6.8z"
                />
              </svg>
              <span>{t('signInWithGoogle')}</span>
            </button>
          </div>
        ) : (
          /* Step 2: Mandatory Country, 18+ Age Gate & Terms */
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  setStep('auth');
                  setErrorMsg('');
                }}
                className="w-9 h-9 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-700 dark:text-neutral-200 shrink-0"
                aria-label={t('back')}
              >
                <ArrowRight className={`w-4 h-4 ${!isRtl ? 'rotate-180' : ''}`} />
              </button>
              <div>
                <h2 className="text-lg font-extrabold text-neutral-900 dark:text-white leading-snug">
                  {t('completeProfileTitle')}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-snug">
                  {t('completeProfileSubtitle')}
                </p>
              </div>
            </div>

            {/* Display Name */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                {t('displayNameLabel')}
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t('onboardingStep2NamePlaceholder')}
                disabled={isLoading}
                className="w-full px-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C]"
              />
            </div>

            {/* Country & Flag Picker */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                {t('countryLabel')} <span className="text-[#FF4D4F]">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowCountryPicker(true)}
                className="w-full px-4 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 flex items-center justify-between text-sm text-neutral-900 dark:text-white"
              >
                <span className="flex items-center gap-2.5 font-semibold">
                  <CountryFlag code={selectedCountry.code} flag={selectedCountry.flag} size="md" />
                  <span>{isRtl ? selectedCountry.nameAr : selectedCountry.nameEn}</span>
                </span>
                <ChevronDown className="w-4 h-4 text-neutral-400" />
              </button>
            </div>

            {/* Gender Selector */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                {t('genderLabel')}
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setGender('male')}
                  className={`py-2.5 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                    gender === 'male'
                      ? 'border-[#4A90E2] bg-[#4A90E2]/10 text-[#4A90E2]'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                  }`}
                >
                  <span>{t('male')} ♂</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGender('female')}
                  className={`py-2.5 rounded-2xl border text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                    gender === 'female'
                      ? 'border-[#FF5C8A] bg-[#FF5C8A]/10 text-[#FF5C8A]'
                      : 'border-neutral-200 dark:border-neutral-700 text-neutral-500'
                  }`}
                >
                  <span>{t('female')} ♀</span>
                </button>
              </div>
            </div>

            {/* Date of Birth 18+ Gate */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                {t('dobLabel')} <span className="text-[#FF4D4F]">*</span>
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => {
                    setDob(e.target.value);
                    setErrorMsg('');
                  }}
                  max={new Date().toISOString().split('T')[0]}
                  className="w-full pr-10 pl-4 py-3 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-900 dark:text-white focus:outline-none focus:border-[#FB176C] tabular-nums"
                />
              </div>
              {dob && (
                <p
                  className={`text-xs mt-1 font-semibold tabular-nums leading-snug ${
                    calculateAge(dob) >= 18 ? 'text-emerald-600' : 'text-[#FF4D4F]'
                  }`}
                >
                  {t('onboardingCalculatedAge', { age: calculateAge(dob) })}{' '}
                  {calculateAge(dob) < 18 ? t('onboardingUnder18Hint') : '✓'}
                </p>
              )}
            </div>

            {/* Optional Referral / Invite Code */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                {t('inviteCodeOptional')}
              </label>
              <div className="relative">
                <Gift className="w-4 h-4 text-emerald-500 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  dir="ltr"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder={t('inviteCodePlaceholder')}
                  disabled={isLoading}
                  className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-700 text-sm text-start text-neutral-900 dark:text-white focus:outline-none focus:border-emerald-500 tabular-nums"
                />
              </div>
              {inviteCode.trim() && referralVerifyState === 'checking' && (
                <p className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 mt-1 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  <span>{t('onboardingCheckingCode')}</span>
                </p>
              )}
              {inviteCode.trim() && referralVerifyState === 'valid' && (
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 leading-snug">
                  <span className="w-4 h-4 rounded-full bg-emerald-500 text-white inline-flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5" strokeWidth={3} />
                  </span>
                  <span>
                    {t('inviteCodeApplied')}
                    {verifiedInviterName
                      ? ` ${t('onboardingCodeAppliedFrom', { name: verifiedInviterName })}`
                      : ''}
                    {t('onboardingCodeBonusSuffix')}
                  </span>
                </div>
              )}
              {inviteCode.trim() && referralVerifyState === 'invalid' && (
                <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-1 leading-snug">
                  {t('onboardingInvalidCode')}
                </p>
              )}
              {inviteCode.trim() && referralVerifyState === 'self' && (
                <p className="text-[11px] font-semibold text-[#FF4D4F] mt-1 leading-snug">
                  {t('storeRedeemErrSelf')}
                </p>
              )}
            </div>

            {/* Mandatory Terms, Privacy & CSAE Checkbox */}
            <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-[#121212] border border-neutral-200 dark:border-neutral-800">
              <label className="flex items-start gap-3 cursor-pointer">
                <button
                  type="button"
                  onClick={() => setAcceptedTerms((v) => !v)}
                  className={`w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    acceptedTerms
                      ? 'bg-gradient-to-br from-[#FB176C] to-[#FD7B13] border-[#FB176C] text-white'
                      : 'border-neutral-300 dark:border-neutral-600 bg-white dark:bg-[#1E1E1E]'
                  }`}
                >
                  {acceptedTerms && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                </button>
                <span className="text-xs text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {t('agreePrefix')}{' '}
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('eula')}
                    className="text-[#FB176C] font-bold underline"
                  >
                    {t('termsEula')}
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('privacy')}
                    className="text-[#FB176C] font-bold underline"
                  >
                    {t('privacyPolicy')}
                  </button>
                  {' '}{t('andWord')}{' '}
                  <button
                    type="button"
                    onClick={() => setActiveLegalDoc('csae')}
                    className="text-[#FB176C] font-bold underline"
                  >
                    {t('csaePolicy')}
                  </button>
                  .
                </span>
              </label>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-[#FF4D4F] text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              disabled={isLoading}
              onClick={handleCompleteGate}
              className="w-full py-3.5 px-3 rounded-2xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#FB176C]/25 transition-all"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <UserCheck className="w-4 h-4" />
              )}
              <span>{t('enterAppBtn')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Country Picker Modal */}
      {showCountryPicker && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center"
          onClick={() => setShowCountryPicker(false)}
        >
          <div
            className="w-full max-w-[430px] bg-white dark:bg-[#1E1E1E] rounded-t-3xl sm:rounded-3xl p-5 max-h-[80dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-neutral-900 dark:text-white mb-3">
              {t('countryLabel')}
            </h3>
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-neutral-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder={t('searchCountryPlaceholder')}
                className="w-full pr-10 pl-4 py-2.5 rounded-2xl bg-neutral-100 dark:bg-[#121212] text-sm text-neutral-900 dark:text-white focus:outline-none"
              />
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800">
              {filteredCountries.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setSelectedCountry(c);
                    setShowCountryPicker(false);
                    setCountrySearch('');
                  }}
                  className="w-full py-3 px-2 flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors"
                >
                  <span className="flex items-center gap-3">
                    <CountryFlag code={c.code} flag={c.flag} size="lg" />
                    <span className="text-sm font-bold text-neutral-900 dark:text-white">
                      {isRtl ? c.nameAr : c.nameEn}
                    </span>
                  </span>
                  {selectedCountry.code === c.code && (
                    <Check className="w-4 h-4 text-[#FB176C]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <LegalDocModal doc={activeLegalDoc} onClose={() => setActiveLegalDoc(null)} />

      {forgotModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => {
            if (!sendingReset) setForgotModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-[360px] bg-white dark:bg-[#1E1E1E] rounded-3xl p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#FB176C]/12 text-[#FB176C] flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </span>
                <h3 className="text-sm font-extrabold text-neutral-900 dark:text-white">
                  {t('resetPasswordTitle')}
                </h3>
              </div>
              <button
                type="button"
                disabled={sendingReset}
                onClick={() => setForgotModalOpen(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSendResetEmail(e)} className="pt-4 space-y-3">
              <p className="text-[11px] text-neutral-600 dark:text-neutral-300 leading-relaxed">
                {t('resetPasswordDesc')}
              </p>

              <div>
                <label className="block text-[11px] font-bold text-neutral-600 dark:text-neutral-300 mb-1">
                  {t('emailLabel')}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    dir="ltr"
                    value={resetEmail}
                    onChange={(e) => {
                      setResetEmail(e.target.value);
                      if (resetError) setResetError('');
                    }}
                    placeholder="name@example.com"
                    autoComplete="email"
                    className="w-full pr-9 pl-3.5 py-2.5 rounded-xl bg-neutral-100 dark:bg-[#121212] text-xs text-start text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#FB176C]/35"
                  />
                </div>
              </div>

              {resetError && (
                <div className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[#FF4D4F] text-[11px] font-bold flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetSuccess && (
                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold flex items-start gap-2">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{resetSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="submit"
                  disabled={sendingReset}
                  className="py-2.5 px-2 rounded-xl bg-gradient-to-r from-[#FB176C] via-[#FB4E36] to-[#FD7B13] hover:brightness-105 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all leading-snug"
                >
                  {sendingReset && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{sendingReset ? t('sending') : t('sendResetLink')}</span>
                </button>
                <button
                  type="button"
                  disabled={sendingReset}
                  onClick={() => setForgotModalOpen(false)}
                  className="py-2.5 px-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-200 text-xs font-bold leading-snug"
                >
                  {t('close')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
