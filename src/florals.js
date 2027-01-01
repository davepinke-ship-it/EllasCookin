/**
 * Custom inline SVG Ukrainian watercolor floral accents:
 * - Sunflowers, cornflowers, red poppies, wheat sprigs, and a delicate vyshyvanka trim.
 */

export function headerFloralLeftSVG() {
  return `
  <svg class="w-28 h-24 sm:w-36 sm:h-28 pointer-events-none select-none shrink-0" viewBox="0 0 160 120" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="wc-sun-left" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FDE047" stop-opacity="0.95" />
        <stop offset="70%" stop-color="#F59E0B" stop-opacity="0.82" />
        <stop offset="100%" stop-color="#D97706" stop-opacity="0.55" />
      </radialGradient>
      <radialGradient id="wc-blue-left" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#93C5FD" stop-opacity="0.9" />
        <stop offset="100%" stop-color="#2563EB" stop-opacity="0.65" />
      </radialGradient>
      <radialGradient id="wc-poppy-left" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#FCA5A5" stop-opacity="0.88" />
        <stop offset="100%" stop-color="#DC2626" stop-opacity="0.72" />
      </radialGradient>
    </defs>
    <!-- Soft watercolor wash behind florals -->
    <circle cx="52" cy="54" r="44" fill="#FDE68A" fill-opacity="0.22" />
    <circle cx="105" cy="40" r="28" fill="#BFDBFE" fill-opacity="0.22" />

    <!-- Wheat sprigs -->
    <path d="M22 108 Q52 68 128 28" stroke="#D97706" stroke-width="1.8" stroke-opacity="0.55" stroke-linecap="round" />
    <ellipse cx="96" cy="44" rx="7" ry="3.2" transform="rotate(-32 96 44)" fill="#F59E0B" fill-opacity="0.55" />
    <ellipse cx="108" cy="37" rx="7" ry="3.2" transform="rotate(-28 108 37)" fill="#FBBF24" fill-opacity="0.6" />
    <ellipse cx="120" cy="31" rx="6.5" ry="3" transform="rotate(-24 120 31)" fill="#D97706" fill-opacity="0.5" />
    <ellipse cx="103" cy="50" rx="6.5" ry="3" transform="rotate(14 103 50)" fill="#F59E0B" fill-opacity="0.5" />
    <ellipse cx="115" cy="43" rx="6.5" ry="3" transform="rotate(14 115 43)" fill="#FBBF24" fill-opacity="0.55" />

    <!-- Sage leaves -->
    <ellipse cx="32" cy="76" rx="16" ry="7" transform="rotate(-40 32 76)" fill="#4ADE80" fill-opacity="0.35" />
    <ellipse cx="74" cy="82" rx="15" ry="6.5" transform="rotate(24 74 82)" fill="#15803D" fill-opacity="0.28" />

    <!-- Sunflower -->
    <g transform="translate(52, 54)">
      <g fill="url(#wc-sun-left)">
        <ellipse cx="0" cy="-22" rx="6" ry="13" />
        <ellipse cx="0" cy="22" rx="6" ry="13" />
        <ellipse cx="-22" cy="0" rx="13" ry="6" />
        <ellipse cx="22" cy="0" rx="13" ry="6" />
        <ellipse cx="-15" cy="-15" rx="6" ry="12" transform="rotate(-45 -15 -15)" />
        <ellipse cx="15" cy="-15" rx="6" ry="12" transform="rotate(45 15 -15)" />
        <ellipse cx="-15" cy="15" rx="6" ry="12" transform="rotate(45 -15 15)" />
        <ellipse cx="15" cy="15" rx="6" ry="12" transform="rotate(-45 15 15)" />
      </g>
      <circle cx="0" cy="0" r="11" fill="#78350F" fill-opacity="0.88" />
      <circle cx="-3" cy="-3" r="3" fill="#B45309" fill-opacity="0.55" />
    </g>

    <!-- Cornflower -->
    <g transform="translate(106, 76)">
      <g fill="url(#wc-blue-left)">
        <ellipse cx="0" cy="-11" rx="4.5" ry="8" />
        <ellipse cx="0" cy="11" rx="4.5" ry="8" />
        <ellipse cx="-11" cy="0" rx="8" ry="4.5" />
        <ellipse cx="11" cy="0" rx="8" ry="4.5" />
        <ellipse cx="-8" cy="-8" rx="4" ry="7" transform="rotate(-45 -8 -8)" />
        <ellipse cx="8" cy="-8" rx="4" ry="7" transform="rotate(45 8 -8)" />
      </g>
      <circle cx="0" cy="0" r="4.5" fill="#1E3A8A" fill-opacity="0.85" />
    </g>

    <!-- Red Poppy -->
    <g transform="translate(24, 34)">
      <circle cx="-5" cy="-3" r="8" fill="url(#wc-poppy-left)" />
      <circle cx="6" cy="-2" r="8" fill="url(#wc-poppy-left)" />
      <circle cx="0" cy="5" r="8" fill="url(#wc-poppy-left)" />
      <circle cx="0" cy="0" r="3.8" fill="#450A0A" fill-opacity="0.85" />
    </g>
  </svg>`;
}

export function headerFloralRightSVG() {
  return `
  <div class="transform -scale-x-100 shrink-0">
    ${headerFloralLeftSVG()}
  </div>`;
}

export function vyshyvankaTrimSVG(extraClass = '') {
  return `
  <div
    class="w-full h-3 opacity-85 shrink-0 ${extraClass}"
    style="background-image: url(&quot;data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='12' viewBox='0 0 24 12'%3E%3Cpath d='M12 1 L17 6 L12 11 L7 6 Z' fill='%23DC2626' fill-opacity='0.7'/%3E%3Cpath d='M12 3.5 L14.5 6 L12 8.5 L9.5 6 Z' fill='%23F59E0B' fill-opacity='0.85'/%3E%3Ccircle cx='2' cy='6' r='1.4' fill='%232563EB' fill-opacity='0.7'/%3E%3Ccircle cx='22' cy='6' r='1.4' fill='%232563EB' fill-opacity='0.7'/%3E%3C/svg%3E&quot;); background-repeat: repeat-x; background-size: 24px 12px;"
    aria-hidden="true"
  ></div>`;
}

export function cardCornerFloralSVG() {
  return `
  <svg class="w-14 h-10 pointer-events-none select-none opacity-80 shrink-0" viewBox="0 0 72 48" fill="none" aria-hidden="true">
    <ellipse cx="48" cy="24" rx="14" ry="8" fill="#FDE68A" fill-opacity="0.32" />
    <path d="M10 38 Q34 22 64 14" stroke="#D97706" stroke-width="1.3" stroke-opacity="0.45" stroke-linecap="round" />
    <ellipse cx="48" cy="18" rx="4.5" ry="2" transform="rotate(-25 48 18)" fill="#F59E0B" fill-opacity="0.55" />
    <ellipse cx="57" cy="15" rx="4.5" ry="2" transform="rotate(-20 57 15)" fill="#FBBF24" fill-opacity="0.6" />
    <!-- Mini Cornflower -->
    <g transform="translate(26, 22)">
      <ellipse cx="0" cy="-6" rx="2.6" ry="5" fill="#60A5FA" fill-opacity="0.8" />
      <ellipse cx="0" cy="6" rx="2.6" ry="5" fill="#60A5FA" fill-opacity="0.8" />
      <ellipse cx="-6" cy="0" rx="5" ry="2.6" fill="#3B82F6" fill-opacity="0.75" />
      <ellipse cx="6" cy="0" rx="5" ry="2.6" fill="#3B82F6" fill-opacity="0.75" />
      <circle cx="0" cy="0" r="2.4" fill="#1E3A8A" fill-opacity="0.85" />
    </g>
    <!-- Mini Sunflower -->
    <g transform="translate(46, 28)">
      <ellipse cx="0" cy="-7" rx="2.5" ry="5" fill="#F59E0B" fill-opacity="0.85" />
      <ellipse cx="0" cy="7" rx="2.5" ry="5" fill="#F59E0B" fill-opacity="0.85" />
      <ellipse cx="-7" cy="0" rx="5" ry="2.5" fill="#FBBF24" fill-opacity="0.85" />
      <ellipse cx="7" cy="0" rx="5" ry="2.5" fill="#FBBF24" fill-opacity="0.85" />
      <circle cx="0" cy="0" r="3.4" fill="#78350F" fill-opacity="0.85" />
    </g>
  </svg>`;
}
