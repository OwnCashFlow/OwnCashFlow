// The drawings and their rules are in docs/logo/. The coin's colour belongs to the logo, not to the theme.
// Both marks stand next to the visible name, so screen readers skip them.

const COIN = "fill-[#F0A202] dark:fill-[#FFB71B]";

type Props = { className?: string };

/** For sizes above 32 px. */
export function LogoMark({ className }: Props) {
  return (
    <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
      <path
        d="M75.7 32A32 32 0 1 0 75.7 64"
        fill="none"
        stroke="currentColor"
        strokeWidth="16"
      />
      <circle cx="80" cy="48" r="10" className={COIN} />
    </svg>
  );
}

/** For sizes up to 32 px, with a larger coin that stays visible. */
export function LogoMarkSmall({ className }: Props) {
  return (
    <svg viewBox="0 0 16 16" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.75 4.008A7 7 0 1 0 12.75 11.992A4 4 0 0 1 10 10.646A4 4 0 1 1 10 5.354A4 4 0 0 1 12.75 4.008Z"
      />
      <circle cx="13" cy="8" r="3" className={COIN} />
    </svg>
  );
}
