import React from 'react';

export const GiftIllustration: React.FC<{ giftId: string; className?: string }> = ({
  giftId,
  className = 'w-12 h-12',
}) => {
  switch (giftId) {
    case 'gift-rose':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FFF0F3" />
          <path d="M32 50V30" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" />
          <path d="M32 40C26 39 23 35 23 31C27 31 31 34 32 40Z" fill="#22C55E" />
          <path d="M32 36C38 35 41 31 41 27C37 27 33 30 32 36Z" fill="#16A34A" />
          <path d="M32 14C25 14 21 20 23 26C25 31 32 33 32 33C32 33 39 31 41 26C43 20 39 14 32 14Z" fill="#FF4D6D" />
          <path d="M32 16C28 16 26 20 27 24C28 27 32 29 32 29C32 29 36 27 37 24C38 20 36 16 32 16Z" fill="#FF758F" />
        </svg>
      );
    case 'gift-coffee':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FEF3C7" />
          <path d="M22 28H42V39C42 44.5 37.5 48 32 48C26.5 48 22 44.5 22 39V28Z" fill="#92400E" />
          <path d="M42 30H45C47.2 30 49 31.8 49 34C49 36.2 47.2 38 45 38H42" stroke="#92400E" strokeWidth="3" />
          <ellipse cx="32" cy="28" rx="10" ry="3" fill="#D97706" />
          <path d="M27 18C27 21 29 21 29 24M33 16C33 19 35 19 35 22M38 18C38 21 36 21 36 24" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'gift-heart':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FFE4EC" />
          <path d="M32 49C32 49 15 38 15 26C15 20.5 19.5 16 25 16C28.3 16 31.1 17.7 32 20C32.9 17.7 35.7 16 39 16C44.5 16 49 20.5 49 26C49 38 32 49 32 49Z" fill="#FF6B8B" />
          <path d="M23 21C21 22 20 24 20 26" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'gift-perfume':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#F3E8FF" />
          <rect x="27" y="13" width="10" height="6" rx="2" fill="#7E22CE" />
          <rect x="29" y="19" width="6" height="4" fill="#D8B4FE" />
          <rect x="20" y="23" width="24" height="26" rx="6" fill="#A855F7" />
          <rect x="25" y="29" width="14" height="12" rx="2" fill="#FAF5FF" />
        </svg>
      );
    case 'gift-bouquet':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FCE7F3" />
          <path d="M21 30L32 51L43 30H21Z" fill="#F472B6" />
          <circle cx="24" cy="24" r="6" fill="#FB7185" />
          <circle cx="32" cy="20" r="7" fill="#EC4899" />
          <circle cx="40" cy="24" r="6" fill="#F43F5E" />
          <circle cx="32" cy="27" r="5" fill="#FDE047" />
        </svg>
      );
    case 'gift-watch':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FEF9C3" />
          <rect x="27" y="12" width="10" height="40" rx="3" fill="#B45309" />
          <circle cx="32" cy="32" r="12" fill="#FACC15" stroke="#92400E" strokeWidth="2.5" />
          <circle cx="32" cy="32" r="8.5" fill="#FFFBEB" />
          <path d="M32 27V32L36 34" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'gift-ring':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#E0F2FE" />
          <circle cx="32" cy="37" r="12" stroke="#F59E0B" strokeWidth="4" />
          <path d="M25 22L32 14L39 22L32 28L25 22Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="1.5" />
        </svg>
      );
    case 'gift-crown':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FEF3C7" />
          <path d="M16 42L14 23L25 31L32 19L39 31L50 23L48 42H16Z" fill="#F59E0B" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />
          <rect x="16" y="42" width="32" height="5" rx="2" fill="#D97706" />
          <circle cx="32" cy="34" r="3" fill="#EF4444" />
        </svg>
      );
    case 'gift-car':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FEE2E2" />
          <path d="M14 37L19 26H43L50 37V43H14V37Z" fill="#EF4444" />
          <path d="M22 28L25 22H39L42 28H22Z" fill="#FCA5A5" />
          <circle cx="22" cy="43" r="5" fill="#1F2937" />
          <circle cx="42" cy="43" r="5" fill="#1F2937" />
          <circle cx="22" cy="43" r="2" fill="#E5E7EB" />
          <circle cx="42" cy="43" r="2" fill="#E5E7EB" />
        </svg>
      );
    case 'gift-yacht':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#E0F2FE" />
          <path d="M14 39H50L44 47H20L14 39Z" fill="#0284C7" />
          <path d="M21 39L28 28H42L46 39H21Z" fill="#FFFFFF" stroke="#0369A1" strokeWidth="1.5" />
          <path d="M12 49C18 47 24 51 32 49C40 47 46 51 52 49" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'gift-palace':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#EDE9FE" />
          <path d="M32 14C27 19 26 24 26 24H38C38 24 37 19 32 14Z" fill="#8B5CF6" />
          <rect x="20" y="24" width="24" height="24" rx="2" fill="#A78BFA" />
          <rect x="15" y="28" width="6" height="20" fill="#7C3AED" />
          <rect x="43" y="28" width="6" height="20" fill="#7C3AED" />
          <path d="M28 48V38C28 35.8 29.8 34 32 34C34.2 34 36 35.8 36 38V48H28Z" fill="#FDE047" />
        </svg>
      );
    case 'gift-rocket':
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FFE4E6" />
          <path d="M32 12C39 20 40 31 38 40H26C24 31 25 20 32 12Z" fill="#FF6B8B" />
          <circle cx="32" cy="27" r="4" fill="#FFFFFF" />
          <path d="M26 35L19 42L26 40V35Z" fill="#FB7185" />
          <path d="M38 35L45 42L38 40V35Z" fill="#FB7185" />
          <path d="M29 41L32 51L35 41H29Z" fill="#FACC15" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} fill="none">
          <circle cx="32" cy="32" r="28" fill="#FFE4EC" />
          <rect x="18" y="26" width="28" height="22" rx="4" fill="#FF6B8B" />
          <rect x="15" y="21" width="34" height="7" rx="3" fill="#F43F5E" />
          <rect x="30" y="21" width="4" height="27" fill="#FDE047" />
        </svg>
      );
  }
};

export const RankCrown: React.FC<{ rank: 1 | 2 | 3; className?: string }> = ({
  rank,
  className = 'w-6 h-6',
}) => {
  const color = rank === 1 ? '#FFD700' : rank === 2 ? '#C0C0C0' : '#CD7F32';
  const stroke = rank === 1 ? '#B45309' : rank === 2 ? '#64748B' : '#7C2D12';
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none">
      <path
        d="M5 24L3 10L11 16L16 6L21 16L29 10L27 24H5Z"
        fill={color}
        stroke={stroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <rect x="5" y="24" width="22" height="3.5" rx="1.5" fill={stroke} opacity="0.35" />
    </svg>
  );
};
