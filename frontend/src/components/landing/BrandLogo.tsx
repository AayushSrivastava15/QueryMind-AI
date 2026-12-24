interface IconProps {
  className?: string;
}

export function QueryMindCubeIcon({ className = 'h-6 w-6' }: IconProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 3L27.2 9.45V22.55L16 29L4.8 22.55V9.45L16 3Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M4.8 9.45L16 16L27.2 9.45"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
      />
      <path
        d="M16 16V29"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function QueryMindLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-[#F5F6F7] ${className}`}>
      <QueryMindCubeIcon className="h-6 w-6 shrink-0" />
      <span className="text-[15px] font-medium tracking-[-0.02em]">QueryMind AI</span>
    </span>
  );
}

export function WindowsIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M1 2.4L6.9 1.6V7.4H1V2.4ZM7.7 1.5L15 0.5V7.4H7.7V1.5ZM1 8.2H6.9V14L1 13.2V8.2ZM7.7 8.2H15V15.1L7.7 14.1V8.2Z" />
    </svg>
  );
}

export function AppleIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M11.18 8.43c-.02-1.8 1.47-2.67 1.54-2.71-.84-1.23-2.15-1.4-2.61-1.42-1.11-.11-2.17.65-2.73.65-.56 0-1.43-.63-2.35-.62-1.21.02-2.33.7-2.95 1.79-1.26 2.18-.32 5.41.9 7.18.6.87 1.32 1.84 2.26 1.81.91-.04 1.25-.58 2.34-.58 1.09 0 1.4.58 2.36.56.97-.02 1.59-.88 2.18-1.75.69-1.01.97-1.98.99-2.03-.02-.01-1.91-.73-1.93-2.88zM9.4 3.16c.5-.6.83-1.44.74-2.28-.72.03-1.59.48-2.1 1.08-.46.53-.86 1.39-.75 2.21.8.06 1.61-.41 2.11-1.01z" />
    </svg>
  );
}

export function OracleLogo({ className = 'h-6' }: IconProps) {
  return (
    <svg
      viewBox="0 0 190 28"
      fill="none"
      className={className}
      role="img"
      aria-label="Oracle Database"
    >
      <text
        x="0"
        y="22"
        fill="#E12B26"
        fontFamily="Inter, system-ui, sans-serif"
        fontWeight="600"
        fontSize="24"
        letterSpacing="0.16em"
      >
        ORACLE
      </text>
    </svg>
  );
}

export function PostgresLogo({ className = 'h-8 w-8' }: IconProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role="img"
      aria-label="PostgreSQL"
    >
      {/* Stylized PostgreSQL elephant emblem in authentic brand blues */}
      <path
        d="M32 10c-9.8 0-17.6 5.3-18.8 14.3-.9 6.6 2.1 12.6 5.8 15.8 1.5 1.3 2.3 3.2 2.2 5.2l-.3 5.2c-.1 2.1 1.5 3.8 3.6 3.8 2 0 3.7-1.6 3.7-3.6l.1-5.6c0-.8.7-1.5 1.5-1.4 1.3.1 2.7.2 4.1.1 2.7 4.7 6.8 9.2 11.4 8.2 3.1-.7 4.5-3.4 4.1-6.5-.5-3.4-2.8-5.1-3.4-8.1-.5-2.6 1.2-4.6 3.1-7.4 2.4-3.5 3.3-8.6 1.6-13.5C48.7 13.7 41.3 10 32 10z"
        fill="#336791"
        stroke="#7CB5E0"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path
        d="M23.5 18.2c-3.8 1.5-6.2 5.6-5.8 10.7.4 5 3.6 8.3 6.8 9.7"
        stroke="#E6F2FA"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M40.5 18.2c3.8 1.5 6.4 5.4 5.9 10.5-.4 4.3-2.6 7.5-5.6 9.1"
        stroke="#E6F2FA"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M26.5 23.5c3.5-1.2 7.5-1.2 11 0"
        stroke="#E6F2FA"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M32 23.2v18.2c0 2.5 1.3 4.8 3.2 6.3"
        stroke="#E6F2FA"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="26.5" cy="27.2" r="1.7" fill="#F5F6F7" />
      <circle cx="37.5" cy="27.2" r="1.7" fill="#F5F6F7" />
    </svg>
  );
}
