export function IntelligenceCoreFallback({ compact = false }: { compact?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="relative flex h-full w-full items-center justify-center select-none"
    >
      {/* Purple atmospheric light beam */}
      <div
        className="pointer-events-none absolute h-[78%] w-[78%] rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle at 52% 38%, rgba(233,165,255,0.24) 0%, rgba(139,92,246,0.22) 36%, rgba(91,33,182,0.10) 64%, rgba(5,5,7,0) 80%)",
        }}
      />

      {/* Sculptural isometric beveled cube SVG */}
      <svg
        viewBox="0 0 420 420"
        className={compact ? "relative z-10 h-56 w-56" : "relative z-10 h-72 w-72 sm:h-88 sm:w-88"}
        fill="none"
      >
        <defs>
          <linearGradient id="qm-top-face" x1="120" y1="68" x2="302" y2="196" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F3C6FF" />
            <stop offset="48%" stopColor="#C084FC" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id="qm-left-face" x1="88" y1="145" x2="210" y2="338" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#171324" />
            <stop offset="55%" stopColor="#09070F" />
            <stop offset="100%" stopColor="#050507" />
          </linearGradient>
          <linearGradient id="qm-right-face" x1="210" y1="186" x2="334" y2="332" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#6D28D9" />
            <stop offset="55%" stopColor="#3B1578" />
            <stop offset="100%" stopColor="#160B2E" />
          </linearGradient>
          <linearGradient id="qm-bevel-edge" x1="100" y1="90" x2="320" y2="320" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5D0FE" stopOpacity="0.9" />
            <stop offset="50%" stopColor="#A78BFA" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#5B21B6" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        {/* Orbital ring */}
        <ellipse
          cx="210"
          cy="222"
          rx="168"
          ry="62"
          transform="rotate(-14 210 222)"
          stroke="#8B5CF6"
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="4 6"
        />

        {/* Top glossy lavender-pink beveled face */}
        <path
          d="M210 74 L322 136 C330 140 330 148 322 152 L218 208 C213 211 207 211 202 208 L98 152 C90 148 90 140 98 136 Z"
          fill="url(#qm-top-face)"
          stroke="url(#qm-bevel-edge)"
          strokeWidth="1.6"
        />

        {/* Almost-black glossy front-left face */}
        <path
          d="M92 148 L204 210 L204 334 C204 340 198 343 192 340 L96 286 C92 283 90 278 90 272 L90 152 Z"
          fill="url(#qm-left-face)"
          stroke="#2E2640"
          strokeWidth="1.4"
        />

        {/* Deep royal violet reflective right face */}
        <path
          d="M328 148 L216 210 L216 334 C216 340 222 343 228 340 L324 286 C328 283 330 278 330 272 L330 152 Z"
          fill="url(#qm-right-face)"
          stroke="url(#qm-bevel-edge)"
          strokeWidth="1.4"
        />

        {/* Center bevel specular seam */}
        <line x1="210" y1="208" x2="210" y2="340" stroke="#E9A5FF" strokeOpacity="0.45" strokeWidth="1.5" />

        {/* Connected orbital database nodes */}
        <circle cx="56" cy="248" r="4" fill="#E9A5FF" />
        <circle cx="364" cy="184" r="4.5" fill="#A78BFA" />
        <circle cx="292" cy="88" r="3" fill="#8B5CF6" />
      </svg>
    </div>
  );
}
