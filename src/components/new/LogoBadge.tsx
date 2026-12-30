/**
 * The visitors badge, drawn as the Comediq Q logo: a white head and the
 * tilted mic tab, outlined in black, with the number inside the head
 * (Dec 30, 2026; replaces the starburst on the home page).
 */
const LogoBadge = ({ className = "" }: { className?: string }) => (
  <div className={`nq-logo-badge ${className}`} role="img" aria-label="15k+ visitors a month">
    <svg viewBox="0 0 200 236" aria-hidden="true">
      <g fill="#FFFFFF" stroke="#0C1D3D" strokeWidth={6} strokeLinejoin="round">
        {/* the mic tab, behind the head's lower right */}
        <g transform="rotate(-24 128 170)">
          <rect x="98" y="120" width="62" height="104" rx="12" />
          <rect x="120" y="168" width="18" height="38" rx="9" fill="none" strokeWidth={5} />
        </g>
        {/* the head */}
        <path d="M100 8 C160 6 192 40 192 92 C192 140 158 170 104 172 C46 174 8 142 8 90 C8 40 44 10 100 8 Z" />
      </g>
      <text x="100" y="86" textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight={800} fontSize="44" fill="#0C1D3D" style={{ fontStretch: "105%" }}>15k+</text>
      <text x="100" y="114" textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight={700} fontSize="17" fill="#0C1D3D">visitors a</text>
      <text x="100" y="134" textAnchor="middle" fontFamily="Archivo, sans-serif" fontWeight={700} fontSize="17" fill="#0C1D3D">month</text>
    </svg>
  </div>
);

export default LogoBadge;
