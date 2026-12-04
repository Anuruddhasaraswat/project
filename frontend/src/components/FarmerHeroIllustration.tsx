export function FarmerHeroIllustration() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/80 bg-gradient-to-b from-[#FAF7F0] to-[#EAE4D6] p-4 shadow-sm">
      <style>{`
        @keyframes swaySlow {
          0%, 100% { transform: rotate(-2deg); }
          50% { transform: rotate(2.5deg); }
        }
        @keyframes swayFast {
          0%, 100% { transform: rotate(2deg); }
          50% { transform: rotate(-3deg); }
        }
        @keyframes sunPulse {
          0%, 100% { transform: scale(1); opacity: 0.9; }
          50% { transform: scale(1.07); opacity: 1; }
        }
        @keyframes floatLeaf {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-7px) rotate(8deg); }
        }
        .sway-slow { transform-origin: bottom center; transform-box: fill-box; animation: swaySlow 4.2s ease-in-out infinite; }
        .sway-fast { transform-origin: bottom center; transform-box: fill-box; animation: swayFast 3.4s ease-in-out infinite; }
        .sun-pulse { transform-origin: center; transform-box: fill-box; animation: sunPulse 5s ease-in-out infinite; }
        .float-leaf { animation: floatLeaf 4.5s ease-in-out infinite; }
      `}</style>

      <svg
        viewBox="0 0 480 360"
        className="h-auto w-full"
        role="img"
        aria-label="Animated illustration of a farmer tending green crops"
      >
        {/* Warm Sun */}
        <g className="sun-pulse">
          <circle cx="385" cy="72" r="42" fill="#E9C46A" opacity="0.28" />
          <circle cx="385" cy="72" r="26" fill="#E9C46A" />
        </g>

        {/* Rolling Distant Hills */}
        <path
          d="M0 245 Q130 195 260 235 T480 220 L480 360 L0 360 Z"
          fill="#2D6A4F"
          opacity="0.18"
        />
        <path
          d="M0 270 Q170 230 330 265 T480 250 L480 360 L0 360 Z"
          fill="#1B4332"
          opacity="0.22"
        />

        {/* Rich Soil Foreground */}
        <path
          d="M0 290 Q240 265 480 292 L480 360 L0 360 Z"
          fill="#6B4F3B"
        />
        <path
          d="M0 302 Q240 280 480 304 L480 360 L0 360 Z"
          fill="#543D2D"
        />

        {/* Swaying Crop Stalks (Left) */}
        <g className="sway-slow">
          <path d="M72 296 Q70 235 64 190" stroke="#2D6A4F" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M68 245 Q42 230 40 208 Q58 214 68 245 Z" fill="#40916C" />
          <path d="M67 220 Q92 204 94 182 Q76 190 67 220 Z" fill="#2D6A4F" />
          <ellipse cx="64" cy="182" rx="7" ry="14" fill="#E9C46A" />
        </g>

        <g className="sway-fast">
          <path d="M118 292 Q122 238 128 198" stroke="#1B4332" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M122 250 Q98 236 96 216 Q114 222 122 250 Z" fill="#2D6A4F" />
          <path d="M124 224 Q148 210 150 190 Q132 198 124 224 Z" fill="#40916C" />
          <ellipse cx="129" cy="190" rx="6.5" ry="13" fill="#E9C46A" />
        </g>

        {/* Farmer Character */}
        <g>
          {/* Legs */}
          <rect x="218" y="242" width="14" height="52" rx="6" fill="#2B3A2E" />
          <rect x="242" y="242" width="14" height="52" rx="6" fill="#2B3A2E" />
          {/* Torso / Shirt */}
          <path d="M206 172 Q237 164 268 172 L262 246 L212 246 Z" fill="#2D6A4F" />
          {/* Apron / Overalls */}
          <path d="M214 190 L260 190 L258 248 L216 248 Z" fill="#C86D51" />
          {/* Head */}
          <circle cx="237" cy="144" r="20" fill="#E5B89B" />
          {/* Straw Hat */}
          <ellipse cx="237" cy="130" rx="34" ry="8" fill="#E9C46A" />
          <path d="M217 130 Q237 104 257 130 Z" fill="#D4A346" />
          {/* Arms & Tablet */}
          <path d="M210 184 L188 210 L214 218" stroke="#E5B89B" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M264 184 L284 210 L258 216" stroke="#E5B89B" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="214" y="206" width="44" height="28" rx="5" fill="#1B4332" stroke="#F6F3EC" strokeWidth="2" />
          <circle cx="236" cy="220" r="5" fill="#E9C46A" />
        </g>

        {/* Swaying Crop Stalks (Right) */}
        <g className="sway-fast">
          <path d="M342 292 Q338 232 332 184" stroke="#2D6A4F" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M338 242 Q312 228 310 206 Q328 212 338 242 Z" fill="#40916C" />
          <path d="M335 215 Q362 200 364 178 Q344 186 335 215 Z" fill="#2D6A4F" />
          <ellipse cx="332" cy="176" rx="7" ry="14" fill="#E9C46A" />
        </g>

        <g className="sway-slow">
          <path d="M396 296 Q400 242 406 202" stroke="#1B4332" strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M399 254 Q375 240 374 218 Q391 226 399 254 Z" fill="#2D6A4F" />
          <path d="M402 228 Q428 214 430 192 Q410 200 402 228 Z" fill="#40916C" />
          <ellipse cx="406" cy="194" rx="6.5" ry="13" fill="#E9C46A" />
        </g>

        {/* Floating Leaf Accent */}
        <g className="float-leaf">
          <path d="M168 118 Q186 102 198 118 Q182 132 168 118 Z" fill="#40916C" opacity="0.85" />
          <path d="M306 104 Q322 90 332 104 Q318 116 306 104 Z" fill="#2D6A4F" opacity="0.8" />
        </g>
      </svg>
    </div>
  );
}
