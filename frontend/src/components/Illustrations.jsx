export function HeroCertificateIllustration({ className = 'w-56 h-44' }) {
  return (
    <svg viewBox="0 0 280 210" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="certCardGrad" x1="20" y1="20" x2="245" y2="175" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F1F5F9" />
        </linearGradient>
        <linearGradient id="goldSealGrad" x1="190" y1="115" x2="232" y2="162" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E6C987" />
          <stop offset="100%" stopColor="#C19A4B" />
        </linearGradient>
      </defs>

      {/* Soft back shadow card */}
      <rect x="44" y="24" width="206" height="142" rx="14" fill="#3B5BDB" fillOpacity="0.22" transform="rotate(4 147 95)" />

      {/* Main certificate card */}
      <rect x="28" y="30" width="212" height="144" rx="14" fill="url(#certCardGrad)" stroke="#D6B56D" strokeWidth="1.5" />
      <rect x="38" y="40" width="192" height="124" rx="9" stroke="#172554" strokeOpacity="0.14" strokeDasharray="4 3" />

      {/* Header ornament */}
      <rect x="94" y="54" width="80" height="7" rx="3.5" fill="#172554" fillOpacity="0.85" />
      <rect x="110" y="67" width="48" height="4" rx="2" fill="#64748B" fillOpacity="0.45" />

      {/* AI detected name zone */}
      <rect x="64" y="83" width="140" height="28" rx="6" fill="#3B5BDB" fillOpacity="0.09" stroke="#3B5BDB" strokeWidth="1.25" strokeDasharray="4 2" />
      <rect x="82" y="94" width="104" height="6" rx="3" fill="#3B5BDB" />

      {/* Body lines */}
      <rect x="76" y="122" width="116" height="4" rx="2" fill="#94A3B8" fillOpacity="0.4" />
      <rect x="92" y="132" width="84" height="4" rx="2" fill="#94A3B8" fillOpacity="0.3" />

      {/* Signature line */}
      <line x1="60" y1="150" x2="108" y2="150" stroke="#172554" strokeOpacity="0.35" strokeWidth="1.5" strokeLinecap="round" />

      {/* Gold Foil Seal & Ribbon */}
      <path d="M202 146L195 178L207 171L214 179L216 146H202Z" fill="#172554" />
      <path d="M214 146L221 178L228 170L239 177L228 146H214Z" fill="#3B5BDB" />
      <circle cx="215" cy="136" r="19" fill="url(#goldSealGrad)" stroke="#FFFFFF" strokeWidth="2" />
      <circle cx="215" cy="136" r="13" stroke="#172554" strokeOpacity="0.28" strokeDasharray="2 2" />
      <path d="M210 136L213.5 139.5L221 132" stroke="#172554" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

      {/* Floating Sparkle Accents */}
      <circle cx="22" cy="54" r="4" fill="#D6B56D" />
      <circle cx="256" cy="48" r="5.5" fill="#D6B56D" fillOpacity="0.85" />
      <circle cx="248" cy="108" r="3" fill="#3B5BDB" fillOpacity="0.8" />
    </svg>
  );
}

export function UploadDropIllustration({ className = 'w-28 h-24' }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
      <rect x="22" y="20" width="96" height="68" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="30" y="28" width="80" height="52" rx="6" fill="#F8F9FC" stroke="#D6B56D" strokeOpacity="0.7" strokeDasharray="4 3" />
      <rect x="48" y="39" width="44" height="5" rx="2.5" fill="#172554" fillOpacity="0.2" />
      <rect x="40" y="50" width="60" height="10" rx="4" fill="#3B5BDB" fillOpacity="0.12" stroke="#3B5BDB" strokeOpacity="0.5" strokeDasharray="3 2" />
      <circle cx="104" cy="70" r="16" fill="#172554" />
      <path d="M104 76V64M104 64L99 69M104 64L109 69" stroke="#D6B56D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="22" cy="22" r="4" fill="#D6B56D" />
    </svg>
  );
}

export function SpreadsheetIllustration({ className = 'w-24 h-20' }) {
  return (
    <svg viewBox="0 0 120 96" fill="none" className={className} aria-hidden="true">
      <rect x="14" y="14" width="92" height="68" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="14" y="14" width="92" height="18" rx="10" fill="#172554" />
      <rect x="14" y="24" width="92" height="8" fill="#172554" />
      <rect x="24" y="20" width="24" height="4" rx="2" fill="#D6B56D" />
      <rect x="54" y="20" width="32" height="4" rx="2" fill="#FFFFFF" fillOpacity="0.65" />
      <line x1="48" y1="32" x2="48" y2="82" stroke="#E2E8F0" />
      <line x1="14" y1="49" x2="106" y2="49" stroke="#E2E8F0" />
      <line x1="14" y1="66" x2="106" y2="66" stroke="#E2E8F0" />
      <rect x="22" y="38" width="18" height="4" rx="2" fill="#64748B" fillOpacity="0.45" />
      <rect x="56" y="38" width="36" height="4" rx="2" fill="#3B5BDB" fillOpacity="0.45" />
      <rect x="22" y="55" width="20" height="4" rx="2" fill="#64748B" fillOpacity="0.45" />
      <rect x="56" y="55" width="32" height="4" rx="2" fill="#3B5BDB" fillOpacity="0.45" />
      <circle cx="98" cy="74" r="12" fill="#10B981" />
      <path d="M93.5 74L96.5 77L102.5 71" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EmptyStateIllustration({ className = 'w-28 h-24' }) {
  return (
    <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
      <circle cx="70" cy="55" r="42" fill="#3B5BDB" fillOpacity="0.06" />
      <rect x="30" y="28" width="80" height="54" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
      <rect x="44" y="42" width="52" height="6" rx="3" fill="#172554" fillOpacity="0.2" />
      <rect x="52" y="54" width="36" height="5" rx="2.5" fill="#64748B" fillOpacity="0.25" />
      <circle cx="98" cy="70" r="11" fill="#F7F0DE" stroke="#D6B56D" strokeWidth="1.5" />
      <path d="M98 65V75M93 70H103" stroke="#172554" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function MailDispatchIllustration({ className = 'w-20 h-16' }) {
  return (
    <svg viewBox="0 0 100 80" fill="none" className={className} aria-hidden="true">
      <rect x="10" y="20" width="80" height="48" rx="9" fill="#172554" />
      <path d="M12 24L50 48L88 24" stroke="#D6B56D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="78" cy="20" r="10" fill="#3B5BDB" stroke="#FFFFFF" strokeWidth="2" />
      <path d="M74 20L77 23L82.5 17.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
