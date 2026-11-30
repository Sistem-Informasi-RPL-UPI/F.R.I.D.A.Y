import type { LoanItemIllustration as IllustrationName } from '../data/peminjamanBarang';

export interface LoanItemIllustrationProps {
  illustration: IllustrationName;
}

export function LoanItemIllustration({
  illustration,
}: LoanItemIllustrationProps) {
  if (illustration === 'camera') {
    return (
      <svg
        viewBox="0 0 120 100"
        className="mhs-basket-illustration"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="27" y="40" width="66" height="42" rx="9" fill="#ffffff" />
        <rect x="43" y="31" width="22" height="12" rx="4" fill="#ffffff" />
        <circle cx="60" cy="61" r="16" fill="#1d2bd7" />
        <circle cx="60" cy="61" r="10" fill="#60a5fa" />
        <circle cx="56" cy="57" r="3" fill="#ffffff" opacity="0.85" />
        <circle cx="83" cy="47" r="3" fill="#bae6fd" />
        <path
          d="M35 48h8"
          stroke="#bae6fd"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (illustration === 'tripod') {
    return (
      <svg
        viewBox="0 0 120 100"
        className="mhs-basket-illustration"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="49" y="24" width="22" height="11" rx="3" fill="#94a3b8" />
        <rect x="42" y="34" width="36" height="9" rx="4" fill="#ffffff" />
        <path
          d="M60 43v28"
          stroke="#0b2239"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M60 70 43 89"
          stroke="#0b2239"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M60 70 77 89"
          stroke="#0b2239"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M60 70v19"
          stroke="#0b2239"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <circle cx="60" cy="43" r="3.5" fill="#1d2bd7" />
      </svg>
    );
  }

  if (illustration === 'projector') {
    return (
      <svg
        viewBox="0 0 120 100"
        className="mhs-basket-illustration"
        aria-hidden="true"
        focusable="false"
      >
        <rect x="20" y="38" width="74" height="33" rx="7" fill="#ffffff" />
        <circle cx="78" cy="54" r="10" fill="#1d2bd7" />
        <circle cx="78" cy="54" r="4" fill="#93c5fd" />
        <rect x="30" y="50" width="26" height="3" rx="1.5" fill="#c7d2fe" />
        <rect x="30" y="57" width="17" height="3" rx="1.5" fill="#dbeafe" />
        <path
          d="M30 71v5h54v-5"
          stroke="#a5b4fc"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <rect x="94" y="49" width="10" height="8" rx="2" fill="#e0e7ff" />
      </svg>
    );
  }

  if (illustration === 'cable') {
    return (
      <svg
        viewBox="0 0 120 100"
        className="mhs-basket-illustration"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M34 62c0 14 52 14 52 0"
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <rect
          x="26"
          y="36"
          width="16"
          height="24"
          rx="4"
          fill="var(--color-surface)"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
        />
        <rect
          x="78"
          y="36"
          width="16"
          height="24"
          rx="4"
          fill="var(--color-surface)"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
        />
        <rect
          x="29"
          y="25"
          width="10"
          height="11"
          rx="2"
          fill="var(--color-secondary)"
        />
        <rect
          x="81"
          y="25"
          width="10"
          height="11"
          rx="2"
          fill="var(--color-secondary)"
        />
        <path
          d="M31 44h6M83 44h6"
          stroke="var(--color-ink-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (illustration === 'power_strip') {
    return (
      <svg
        viewBox="0 0 120 100"
        className="mhs-basket-illustration"
        aria-hidden="true"
        focusable="false"
      >
        <rect
          x="20"
          y="40"
          width="74"
          height="24"
          rx="7"
          fill="var(--color-surface)"
          stroke="var(--color-border-strong)"
          strokeWidth="2.5"
        />
        <circle cx="33" cy="52" r="5" fill="var(--color-primary)" />
        <circle cx="48" cy="52" r="5" fill="var(--color-primary)" />
        <circle cx="63" cy="52" r="5" fill="var(--color-primary)" />
        <circle cx="78" cy="52" r="5" fill="var(--color-primary)" />
        <path
          d="M94 52h10c3 0 5 2 5 5v14"
          fill="none"
          stroke="var(--color-ink-primary)"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 120 100"
      className="mhs-basket-illustration"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="28" y="38" width="64" height="42" rx="9" fill="#ffffff" />
      <circle cx="60" cy="59" r="15" fill="#1d2bd7" />
      <circle cx="60" cy="59" r="8" fill="#93c5fd" />
      <rect x="36" y="48" width="10" height="4" rx="2" fill="#dbeafe" />
    </svg>
  );
}
