import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";

/**
 * Global inline SVG turbulence filters for datoxicwaltz-style cursed writhing text
 * and aged grimoire parchment paper grain.
 */
export function HorrorSvgFilters() {
  return (
    <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden="true">
      <defs>
        <filter id="cursed-squiggly-0">
          <feTurbulence baseFrequency="0.02" numOctaves="3" result="noise" seed="0" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.2" />
        </filter>
        <filter id="cursed-squiggly-1">
          <feTurbulence baseFrequency="0.02" numOctaves="3" result="noise" seed="2" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.0" />
        </filter>
        <filter id="cursed-squiggly-2">
          <feTurbulence baseFrequency="0.02" numOctaves="3" result="noise" seed="4" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.0" />
        </filter>
        <filter id="aged-paper-rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="4" result="rough" />
          <feDiffuseLighting in="rough" lightingColor="#e8d8b9" surfaceScale="1.4">
            <feDistantLight azimuth="45" elevation="58" />
          </feDiffuseLighting>
        </filter>
      </defs>
    </svg>
  );
}

/**
 * Animated chalk/blood Devil's Trap sigil that physically draws itself via stroke pathLength.
 */
export function DevilsTrapSigil({ size = 120, active = false, color = "#8b0000" }) {
  return (
    <motion.svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      className="devils-trap-svg"
      initial={{ rotate: 0, opacity: 0.75 }}
      animate={{
        rotate: active ? 360 : 0,
        opacity: active ? 1 : 0.72,
      }}
      transition={{
        rotate: { duration: 38, repeat: Infinity, ease: "linear" },
        opacity: { duration: 0.4 },
      }}
      aria-hidden="true"
    >
      {/* Outer double binding circles */}
      <motion.circle
        cx="100"
        cy="100"
        r="92"
        fill="none"
        stroke={color}
        strokeWidth="2.5"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.4, ease: "easeOut" }}
      />
      <motion.circle
        cx="100"
        cy="100"
        r="82"
        fill="none"
        stroke={color}
        strokeWidth="1.3"
        strokeDasharray="5 4"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.7, ease: "easeOut" }}
      />
      {/* Five-pointed Solomon Pentagram */}
      <motion.polygon
        points="100,18 148,166 22,74 178,74 52,166"
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.9, delay: 0.15, ease: "easeInOut" }}
      />
      {/* Inner containment ring & binding sigils at the 5 points */}
      <circle cx="100" cy="100" r="30" fill="none" stroke={color} strokeWidth="1.2" opacity="0.7" />
      <circle cx="100" cy="48" r="6" fill="none" stroke={color} strokeWidth="1.4" />
      <circle cx="150" cy="84" r="6" fill="none" stroke={color} strokeWidth="1.4" />
      <circle cx="131" cy="143" r="6" fill="none" stroke={color} strokeWidth="1.4" />
      <circle cx="69" cy="143" r="6" fill="none" stroke={color} strokeWidth="1.4" />
      <circle cx="50" cy="84" r="6" fill="none" stroke={color} strokeWidth="1.4" />
    </motion.svg>
  );
}

/**
 * Raccoon-City tribute: Oversized classic-rock 12" vinyl record peeking from behind the leather desk frame.
 */
export function PeekingVinylRecord({ spinningFast = false, trackTitle = "" }) {
  return (
    <div className={`peeking-vinyl-wrap ${spinningFast ? "fast" : ""}`} title={trackTitle}>
      <svg viewBox="0 0 260 260" className="peeking-vinyl-svg" aria-hidden="true">
        <defs>
          <radialGradient id="vinylGrooves" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1c1917" />
            <stop offset="36%" stopColor="#0b0a09" />
            <stop offset="38%" stopColor="#292421" />
            <stop offset="56%" stopColor="#0e0d0c" />
            <stop offset="72%" stopColor="#26211e" />
            <stop offset="88%" stopColor="#0a0908" />
            <stop offset="100%" stopColor="#1f1b18" />
          </radialGradient>
        </defs>
        <circle cx="130" cy="130" r="126" fill="url(#vinylGrooves)" stroke="#3d2c1d" strokeWidth="2" />
        <circle cx="130" cy="130" r="108" fill="none" stroke="rgba(230,180,34,0.09)" strokeWidth="1" />
        <circle cx="130" cy="130" r="92" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
        <circle cx="130" cy="130" r="76" fill="none" stroke="rgba(230,180,34,0.08)" strokeWidth="1" />
        {/* Vintage blood-amber record center label */}
        <circle cx="130" cy="130" r="46" fill="#8b0000" stroke="#e6b422" strokeWidth="2" />
        <path d="M 86 130 A 44 44 0 0 1 174 130 Z" fill="#b96f00" opacity="0.85" />
        <text
          x="130"
          y="116"
          textAnchor="middle"
          fill="#120b07"
          fontSize="9"
          fontFamily="Courier Prime, monospace"
          fontWeight="700"
        >
          IMPALA TAPES
        </text>
        <text
          x="130"
          y="152"
          textAnchor="middle"
          fill="#f4e7ce"
          fontSize="7.5"
          fontFamily="Courier Prime, monospace"
        >
          KANSAS // 1967
        </text>
        <circle cx="130" cy="130" r="7" fill="#090807" stroke="#d4af37" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

/**
 * WaywardSon.online tribute: Atmospheric full-moon dead-oak forest & 1967 Impala silhouette.
 */
export function MoonlitForestHeader({ characterName }) {
  return (
    <div className="moonlit-banner">
      <svg viewBox="0 0 420 175" preserveAspectRatio="xMidYMax slice" className="moonlit-svg" aria-hidden="true">
        <defs>
          <radialGradient id="bloodMoonGlow" cx="68%" cy="36%" r="44%">
            <stop offset="0%" stopColor="rgba(232, 220, 198, 0.95)" />
            <stop offset="16%" stopColor="rgba(180, 145, 110, 0.35)" />
            <stop offset="52%" stopColor="rgba(139, 0, 0, 0.16)" />
            <stop offset="100%" stopColor="rgba(6, 5, 5, 0)" />
          </radialGradient>
          <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#050404" />
            <stop offset="60%" stopColor="#130b0b" />
            <stop offset="100%" stopColor="#070606" />
          </linearGradient>
        </defs>

        <rect width="420" height="175" fill="url(#nightSky)" />
        <circle cx="286" cy="62" r="72" fill="url(#bloodMoonGlow)" />
        {/* Full Moon with subtle crater shadow */}
        <circle cx="286" cy="62" r="20" fill="#dfd5c3" opacity="0.92" />
        <circle cx="292" cy="58" r="5" fill="#bfb29c" opacity="0.45" />
        <circle cx="280" cy="67" r="3.5" fill="#bfb29c" opacity="0.4" />

        {/* Creeping low graveyard fog */}
        <ellipse cx="210" cy="148" rx="230" ry="22" fill="rgba(190, 175, 158, 0.08)" />

        {/* Gnarled dead oak tree silhouette on left */}
        <path
          d="M0,175 L0,18 Q36,34 62,56 Q95,35 138,22 Q105,45 82,66 Q125,68 166,54 Q122,78 74,82 Q52,115 46,175 Z"
          fill="#040303"
        />
        {/* Distant pine/treeline horizon */}
        <path
          d="M0,156 L32,148 L55,153 L88,144 L120,152 L156,146 L195,154 L240,149 L285,154 L335,145 L380,151 L420,146 L420,175 L0,175 Z"
          fill="#050404"
        />

        {/* Two hunter silhouettes & classic muscle car roofline against the moonlit mist */}
        <path
          d="M172,158 L184,144 L224,143 L238,154 L252,156 L252,165 L164,165 L164,158 Z"
          fill="#020202"
        />
        {/* Sam (taller) & Dean silhouettes */}
        <path
          d="M274,166 L276,136 Q276,129 281,129 Q286,129 286,136 L289,166 Z M278,124 A3.8,3.8 0 1,1 285,124 A3.8,3.8 0 1,1 278,124"
          fill="#020202"
        />
        <path
          d="M298,166 L300,140 Q300,133 305,133 Q310,133 310,140 L312,166 Z M301.5,128 A3.6,3.6 0 1,1 308.5,128 A3.6,3.6 0 1,1 301.5,128"
          fill="#020202"
        />
      </svg>
      <div className="moonlit-caption">
        <span className="wayward-script">WAYWARD</span>
        <span className="active-vessel-tag">{characterName}</span>
      </div>
    </div>
  );
}

/**
 * Faithful 3D-tilting replica of Dean Winchester's homemade perfboard Supernatural EMF Meter:
 * - Green soldered perfboard PCB, 5 top clear-dome red LEDs, red-wound chrome antenna,
 *   hand-wound copper coil, rainbow jumper wire harness, yellow-to-red 3-band LOW/DANGER dial,
 *   ribbed acrylic lower plate, and true center-pivoting spring-physics needle!
 */
export function AnalogEmfMeter({ baseLevel = 1.1, spikeLevel = 3.5, active = false }) {
  const [reading, setReading] = useState(baseLevel);
  const [needleAngle, setNeedleAngle] = useState(-38);
  const [testSpike, setTestSpike] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 30 });

  const targetAngleRef = React.useRef(-38);
  const currAngleRef = React.useRef(-38);
  const velRef = React.useRef(0);

  // Update target EMF reading & needle target angle (-48deg = 0.0 mG, +48deg = 5.0 mG)
  useEffect(() => {
    const isHot = active || testSpike;
    const timer = setInterval(() => {
      const target = testSpike ? 4.85 : active ? spikeLevel : baseLevel;
      const jitter = (Math.random() - 0.48) * (isHot ? 0.95 : 0.35);
      const next = Math.max(0.15, Math.min(5.0, target + jitter));
      setReading(Number(next.toFixed(2)));
      targetAngleRef.current = -47 + (next / 5.0) * 94;
    }, isHot ? 160 : 520);
    return () => clearInterval(timer);
  }, [baseLevel, spikeLevel, active, testSpike]);

  // Real analog galvanometer spring-damper physics at 60fps
  useEffect(() => {
    let rafId;
    const step = () => {
      const force = (targetAngleRef.current - currAngleRef.current) * 0.14;
      velRef.current = (velRef.current + force) * 0.76;
      currAngleRef.current += velRef.current;
      setNeedleAngle(currAngleRef.current);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, []);

  function handleMouseMove(e) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 16,
      ry: (px - 0.5) * 18,
      gx: px * 100,
      gy: py * 100,
    });
  }

  function handleMouseLeave() {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 });
  }

  const litCount = Math.min(5, Math.max(1, Math.round((reading / 5.0) * 5)));
  const isDanger = reading >= 3.5;

  return (
    <div
      className={`dean-emf-stage ${isDanger ? "emf-danger-glow" : ""}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="emf-readout-bar">
        <span className="emf-title">DEAN&apos;S EMF METER</span>
        <span className={`emf-val ${isDanger ? "danger" : ""}`}>
          {(reading / 5).toFixed(2)} mG
        </span>
      </div>

      <div
        className="dean-emf-3d-body"
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        <svg viewBox="0 0 244 212" className="dean-emf-svg" role="img" aria-label="Dean Winchester's homemade EMF meter">
          <defs>
            {/* Soldered green perfboard pattern */}
            <pattern id="perfGrid" width="8" height="8" patternUnits="userSpaceOnUse">
              <rect width="8" height="8" fill="#176937" />
              <circle cx="4" cy="4" r="2.1" fill="#c7a454" opacity="0.65" />
              <circle cx="4" cy="4" r="1.1" fill="#0d3d1f" />
            </pattern>
            {/* Copper coil metallic gradient */}
            <linearGradient id="copperWire" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#6e2e0f" />
              <stop offset="45%" stopColor="#e89b5a" />
              <stop offset="75%" stopColor="#b85a22" />
              <stop offset="100%" stopColor="#5c2309" />
            </linearGradient>
            {/* Red-wound antenna coil gradient */}
            <linearGradient id="redCoil" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#4f0505" />
              <stop offset="45%" stopColor="#d92626" />
              <stop offset="100%" stopColor="#450404" />
            </linearGradient>
            {/* Chrome shaft gradient */}
            <linearGradient id="chromeMetal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5a5f66" />
              <stop offset="45%" stopColor="#e6ecf2" />
              <stop offset="100%" stopColor="#3e4247" />
            </linearGradient>
            {/* Ribbed clear acrylic lower plate */}
            <pattern id="ribbedGlass" width="4" height="3" patternUnits="userSpaceOnUse">
              <rect width="4" height="1.5" fill="rgba(230,238,242,0.52)" />
              <rect y="1.5" width="4" height="1.5" fill="rgba(120,130,138,0.45)" />
            </pattern>
            {/* Dynamic specular glass glare */}
            <radialGradient id="glassGlare" cx={`${tilt.gx}%`} cy={`${tilt.gy}%`} r="65%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="45%" stopColor="rgba(255,255,255,0.06)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </radialGradient>
            <filter id="ledHalo" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* 5 Clear-Dome Top Red LEDs */}
          {[62, 92, 122, 152, 182].map((cx, idx) => {
            const isLit = idx < litCount;
            return (
              <g key={cx}>
                <rect x={cx - 4} y="16" width="8" height="7" fill="#9ea6ad" />
                <path
                  d={`M ${cx - 6} 18 L ${cx - 6} 9 A 6 6 0 0 1 ${cx + 6} 9 L ${cx + 6} 18 Z`}
                  fill={isLit ? "#ff2626" : "rgba(215, 224, 232, 0.32)"}
                  stroke={isLit ? "#ff9494" : "#8d969e"}
                  strokeWidth="1"
                  filter={isLit ? "url(#ledHalo)" : undefined}
                />
                {isLit && <circle cx={cx - 1.5} cy="8" r="2.2" fill="#ffe0e0" opacity="0.9" />}
              </g>
            );
          })}

          {/* Main Green Perfboard PCB */}
          <rect x="28" y="21" width="194" height="178" rx="4" fill="url(#perfGrid)" stroke="#0f4724" strokeWidth="2.5" />

          {/* Left Telescoping Chrome Antenna + Red Enamel Wire Coil */}
          <rect x="9" y="10" width="9" height="158" rx="2" fill="url(#chromeMetal)" stroke="#24272b" strokeWidth="1" />
          <rect x="6" y="7" width="15" height="4" rx="1.5" fill="url(#chromeMetal)" />
          {/* Mounting straps */}
          <rect x="7" y="48" width="26" height="11" rx="2" fill="url(#chromeMetal)" stroke="#2d3136" strokeWidth="1" />
          <rect x="7" y="130" width="26" height="11" rx="2" fill="url(#chromeMetal)" stroke="#2d3136" strokeWidth="1" />
          {/* Red coil windings */}
          <rect x="8" y="60" width="11" height="69" fill="url(#redCoil)" stroke="#380404" strokeWidth="1" />
          {Array.from({ length: 14 }, (_, k) => (
            <line key={k} x1="8" y1={63 + k * 4.8} x2="19" y2={63 + k * 4.8} stroke="#2b0303" strokeWidth="0.9" />
          ))}

          {/* Right Side Hand-Wound Copper Induction Coil */}
          <rect x="197" y="54" width="16" height="86" rx="4" fill="url(#copperWire)" stroke="#4a1e09" strokeWidth="1.2" />
          {Array.from({ length: 17 }, (_, k) => (
            <line key={k} x1="197" y1={58 + k * 4.9} x2="213" y2={58 + k * 4.9} stroke="#3d1706" strokeWidth="1" />
          ))}

          {/* Yellow / White Capacitors above the meter */}
          <rect x="64" y="34" width="9" height="15" rx="1" fill="#e0c32f" stroke="#5e4f0c" strokeWidth="0.8" />
          <rect x="96" y="34" width="9" height="15" rx="1" fill="#dcd7c9" stroke="#5c5952" strokeWidth="0.8" />
          <rect x="136" y="34" width="9" height="15" rx="1" fill="#dcd7c9" stroke="#5c5952" strokeWidth="0.8" />
          <rect x="168" y="34" width="9" height="15" rx="1" fill="#e0c32f" stroke="#5e4f0c" strokeWidth="0.8" />

          {/* Rainbow Jumper Wire Harness (Yellow, Orange, Green, Blue, White) */}
          <path d="M 38 190 L 38 42 Q 38 27 56 27 L 216 27" fill="none" stroke="#f0c824" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M 41 190 L 41 44 Q 41 30 58 30 L 218 30" fill="none" stroke="#e65c19" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 35 190 L 35 45 Q 35 33 54 33 L 214 33" fill="none" stroke="#1e78d4" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M 44 166 L 198 166 Q 214 166 214 148 L 214 50" fill="none" stroke="#e64519" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 44 169 L 200 169 Q 217 169 217 150 L 217 52" fill="none" stroke="#f2c929" strokeWidth="2.2" strokeLinecap="round" />

          {/* ICONIC BLACK ACRYLIC ANALOG VU METER HOUSING */}
          <rect x="52" y="54" width="140" height="106" rx="4" fill="#090909" stroke="#b8c0c7" strokeWidth="2.4" />
          <rect x="55" y="57" width="134" height="100" rx="2" fill="#070707" stroke="#33383d" strokeWidth="1" />

          {/* Meter Header Markings */}
          <text x="122" y="69" textAnchor="middle" fill="#e5e9ed" fontSize="7.4" fontFamily="Courier Prime, monospace" fontWeight="700" letterSpacing="0.5">
            ELECTRO MAGNETIC
          </text>
          <text x="72" y="82" textAnchor="middle" fill="#c7cdd1" fontSize="5.4" fontFamily="Courier Prime, monospace">.01mg</text>
          <text x="122" y="76" textAnchor="middle" fill="#c7cdd1" fontSize="5.4" fontFamily="Courier Prime, monospace">.5mg</text>
          <text x="172" y="82" textAnchor="middle" fill="#c7cdd1" fontSize="5.4" fontFamily="Courier Prime, monospace">1.0mg</text>

          {/* 3 Concentric Yellow -> Red (LOW -> DANGER) Curved Scale Bands */}
          {/* Outer Band */}
          <path d="M 73 102 A 62 62 0 0 1 131 85" fill="none" stroke="#e8c828" strokeWidth="9" />
          <path d="M 134 85 A 62 62 0 0 1 171 102" fill="none" stroke="#d92323" strokeWidth="9" />
          {/* Middle Band */}
          <path d="M 82 111 A 49 49 0 0 1 130 98" fill="none" stroke="#e8c828" strokeWidth="8" />
          <path d="M 133 98 A 49 49 0 0 1 162 111" fill="none" stroke="#d92323" strokeWidth="8" />
          {/* Inner Band */}
          <path d="M 91 120 A 36 36 0 0 1 128 110" fill="none" stroke="#e8c828" strokeWidth="7" />
          <path d="M 131 110 A 36 36 0 0 1 153 120" fill="none" stroke="#d92323" strokeWidth="7" />

          {/* LOW & DANGER labels inside the outer band */}
          <text x="84" y="99" fill="#0b0b0b" fontSize="7" fontWeight="900" fontFamily="Arial, sans-serif" transform="rotate(-24, 84, 99)">
            LOW
          </text>
          <text x="142" y="92" fill="#0b0b0b" fontSize="6.6" fontWeight="900" fontFamily="Arial, sans-serif" transform="rotate(19, 142, 92)">
            DANGER
          </text>

          {/* TRUE CENTER-PIVOTING RED ANALOG NEEDLE (pivots cleanly at 122, 138!) */}
          <g transform={`rotate(${needleAngle.toFixed(2)}, 122, 138)`}>
            <line x1="122" y1="138" x2="122" y2="78" stroke="#ff2929" strokeWidth="2.1" strokeLinecap="round" />
            <line x1="122" y1="138" x2="122" y2="78" stroke="#ff9494" strokeWidth="0.6" strokeLinecap="round" />
          </g>

          {/* Ribbed Clear Acrylic Lower Plate covering needle pivot */}
          <path
            d="M 56 134 L 98 134 A 26 26 0 0 1 146 134 L 188 134 L 188 156 L 56 156 Z"
            fill="url(#ribbedGlass)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.8"
          />
          {/* Black Slotted Zero-Adjust Screw */}
          <circle cx="122" cy="146" r="8" fill="#17191c" stroke="#9ea6ad" strokeWidth="1.5" />
          <line x1="118" y1="142" x2="126" y2="150" stroke="#4f565e" strokeWidth="2" />

          {/* Dynamic 3D Specular Glass Glare over Acrylic Face */}
          <rect x="52" y="54" width="140" height="106" rx="4" fill="url(#glassGlare)" pointerEvents="none" />

          {/* Bottom Hardware: Blue Trimpots, Black EECO Dial & Clickable Toggle Switch */}
          <rect x="46" y="175" width="15" height="15" rx="1.5" fill="#1c74c7" stroke="#0d3d6b" strokeWidth="1" />
          <circle cx="53.5" cy="182.5" r="4" fill="#c7d8eb" />
          <rect x="104" y="173" width="36" height="22" rx="2" fill="#1a1c1e" stroke="#454a4f" strokeWidth="1" />
          <circle cx="122" cy="185" r="5" fill="#0d0e10" stroke="#7c858c" strokeWidth="1.2" />
          {/* Clickable Red-Body Chrome Toggle Switch (triggers Ghost Test Spike!) */}
          <g
            className="emf-toggle-switch"
            onClick={() => setTestSpike((s) => !s)}
            style={{ cursor: "pointer" }}
          >
            <title>Click switch to test ghost EMF spike!</title>
            <rect x="154" y="174" width="22" height="18" rx="2" fill={testSpike ? "#d92b2b" : "#a83823"} stroke="#4d140a" strokeWidth="1.2" />
            <line
              x1="165"
              y1="189"
              x2={testSpike ? "171" : "160"}
              y2="207"
              stroke="url(#chromeMetal)"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </g>
          <rect x="188" y="175" width="15" height="15" rx="1.5" fill="#1c74c7" stroke="#0d3d6b" strokeWidth="1" />
          <circle cx="195.5" cy="182.5" r="4" fill="#c7d8eb" />
        </svg>
      </div>
    </div>
  );
}

/**
 * Drifting cursed ash motes + candle flicker vignette + optional CRT horror scanlines.
 */
export function HorrorAtmosphere({ fx }) {
  const motes = Array.from({ length: 18 }, (_, i) => ({
    id: i,
    left: `${(i * 19 + 7) % 96}%`,
    delay: `${(i * 0.7) % 9}s`,
    duration: `${9 + (i % 6) * 2}s`,
    size: 2 + (i % 3),
  }));

  return (
    <>
      {fx.candle && <div className="candle-vignette" aria-hidden="true" />}
      {fx.crt && <div className="crt-horror-scanlines" aria-hidden="true" />}
      {fx.ash && (
        <div className="ash-layer" aria-hidden="true">
          {motes.map((m) => (
            <span
              key={m.id}
              className="ash-mote"
              style={{
                left: m.left,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: m.delay,
                animationDuration: m.duration,
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
