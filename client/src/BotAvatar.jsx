export default function BotAvatar({ bot, size = 44 }) {
  const uid = String(bot?.id || bot?.name || 'bot').replace(/[^a-zA-Z0-9]/g, '');
  const elo = Number(bot?.elo) || 800;

  // Distinct character designs per rating tier
  let palette = {
    bgTop: '#2563eb',
    bgBot: '#0f172a',
    skinLight: '#f8d0b0',
    skinShadow: '#d99b72',
    hairMain: '#292524',
    hairHighlight: '#57534e',
    eyeColor: '#1d4ed8',
    outfitMain: '#1e3a8a',
    outfitAccent: '#3b82f6',
    style: 'casual',
  };

  if (elo <= 400) {
    // Cheerful young beginner in warm hoodie & backwards cap
    palette = {
      bgTop: '#4d7c0f',
      bgBot: '#142608',
      skinLight: '#fbd3b4',
      skinShadow: '#dfa278',
      hairMain: '#78350f',
      hairHighlight: '#b45309',
      eyeColor: '#15803d',
      outfitMain: '#365314',
      outfitAccent: '#84cc16',
      style: 'cap',
    };
  } else if (elo <= 750) {
    // Studio streamer / gamer with over-ear headset & fade haircut
    palette = {
      bgTop: '#0369a1',
      bgBot: '#082f49',
      skinLight: '#e6b18a',
      skinShadow: '#b97c54',
      hairMain: '#18181b',
      hairHighlight: '#3f3f46',
      eyeColor: '#0284c7',
      outfitMain: '#1e293b',
      outfitAccent: '#38bdf8',
      style: 'headset',
    };
  } else if (elo <= 1100) {
    // Club tactician with tortoiseshell glasses & collared sweater
    palette = {
      bgTop: '#6d28d9',
      bgBot: '#1e1b4b',
      skinLight: '#f3c6a5',
      skinShadow: '#c98e67',
      hairMain: '#3b2f2f',
      hairHighlight: '#6b5344',
      eyeColor: '#4f46e5',
      outfitMain: '#312e81',
      outfitAccent: '#a78bfa',
      style: 'glasses',
    };
  } else if (elo <= 1450) {
    // Tournament player in sharp blazer & side-parted hair
    palette = {
      bgTop: '#b45309',
      bgBot: '#271203',
      skinLight: '#c68b63',
      skinShadow: '#8d5534',
      hairMain: '#0f0f0f',
      hairHighlight: '#2e2e2e',
      eyeColor: '#78350f',
      outfitMain: '#1c1917',
      outfitAccent: '#f59e0b',
      style: 'blazer',
    };
  } else if (elo <= 1850) {
    // International Master in tailored turtleneck & intense gaze
    palette = {
      bgTop: '#b91c1c',
      bgBot: '#2a0808',
      skinLight: '#f1c29f',
      skinShadow: '#c2855c',
      hairMain: '#1f2937',
      hairHighlight: '#4b5563',
      eyeColor: '#991b1b',
      outfitMain: '#18181b',
      outfitAccent: '#ef4444',
      style: 'master',
    };
  } else {
    // Grandmaster / Engine Boss in gold-trimmed suit & emerald glow
    palette = {
      bgTop: '#1f241d',
      bgBot: '#090a09',
      skinLight: '#e2e8f0',
      skinShadow: '#94a3b8',
      hairMain: '#09090b',
      hairHighlight: '#81b64c',
      eyeColor: '#81b64c',
      outfitMain: '#111827',
      outfitAccent: '#f7c631',
      style: 'grandmaster',
    };
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.22),
        overflow: 'hidden',
        flexShrink: 0,
        border: elo >= 1900 ? '1.5px solid #f7c631' : '1px solid rgba(255,255,255,0.16)',
        boxShadow: '0 4px 12px rgba(0,0,0,0.45)',
        background: palette.bgBot,
      }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
        <defs>
          <radialGradient id={`bg_${uid}`} cx="50%" cy="30%" r="75%">
            <stop offset="0%" stopColor={palette.bgTop} />
            <stop offset="100%" stopColor={palette.bgBot} />
          </radialGradient>
          <linearGradient id={`skin_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.skinLight} />
            <stop offset="100%" stopColor={palette.skinShadow} />
          </linearGradient>
          <linearGradient id={`hair_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.hairHighlight} />
            <stop offset="100%" stopColor={palette.hairMain} />
          </linearGradient>
          <linearGradient id={`coat_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.outfitAccent} />
            <stop offset="35%" stopColor={palette.outfitMain} />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
        </defs>

        {/* Studio Backdrop + Subtle Rim Glow */}
        <rect width="100" height="100" fill={`url(#bg_${uid})`} />
        <circle cx="50" cy="42" r="34" fill="#ffffff" opacity="0.06" />

        {/* Shoulders & Layered Jacket / Collar */}
        <path d="M12 100 C12 74, 88 74, 88 100 Z" fill={`url(#coat_${uid})`} />
        {/* Shirt V-neck / Collar folds */}
        <polygon points="36,75 50,94 64,75" fill="#f8fafc" opacity="0.9" />
        <polygon points="35,74 43,92 50,86" fill={palette.outfitMain} />
        <polygon points="65,74 57,92 50,86" fill={palette.outfitMain} />
        {elo >= 1450 && (
          <polygon points="48,84 52,84 53,100 47,100" fill={palette.outfitAccent} />
        )}

        {/* Neck with Chin Shadow */}
        <path d="M41 60 L59 60 L60 77 C54 81, 46 81, 40 77 Z" fill={`url(#skin_${uid})`} />
        <ellipse cx="50" cy="64" rx="9" ry="4" fill="#000000" opacity="0.18" />

        {/* Ears with Inner Ear Shading */}
        <ellipse cx="29" cy="46" rx="4.2" ry="6.5" fill={palette.skinShadow} />
        <ellipse cx="71" cy="46" rx="4.2" ry="6.5" fill={palette.skinShadow} />

        {/* Sculpted Face / Jawline */}
        <path
          d="M30 34 C30 20, 70 20, 70 34 L69 48 C68 60, 58 66, 50 66 C42 66, 32 60, 31 48 Z"
          fill={`url(#skin_${uid})`}
        />

        {/* Nose Bridge & Subtle Shadow */}
        <path d="M50 39 L48 50 L52 51" fill="none" stroke={palette.skinShadow} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

        {/* Detailed Eyes (Sclera, Colored Iris, Pupil, Catchlight) */}
        <g>
          {/* Left Eye */}
          <ellipse cx="40.5" cy="43.5" rx="4.6" ry="3.1" fill="#ffffff" />
          <circle cx="40.8" cy="43.5" r="2.3" fill={palette.eyeColor} />
          <circle cx="40.8" cy="43.5" r="1.1" fill="#09090b" />
          <circle cx="41.6" cy="42.6" r="0.7" fill="#ffffff" />

          {/* Right Eye */}
          <ellipse cx="59.5" cy="43.5" rx="4.6" ry="3.1" fill="#ffffff" />
          <circle cx="59.2" cy="43.5" r="2.3" fill={palette.eyeColor} />
          <circle cx="59.2" cy="43.5" r="1.1" fill="#09090b" />
          <circle cx="60.0" cy="42.6" r="0.7" fill="#ffffff" />
        </g>

        {/* Expressive Eyebrows */}
        <path
          d={elo >= 1500 ? 'M35 38.5 Q40.5 37 45.5 39.5' : 'M35 38 Q40.5 35.8 45.5 38'}
          fill="none"
          stroke={palette.hairMain}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d={elo >= 1500 ? 'M65 38.5 Q59.5 37 54.5 39.5' : 'M65 38 Q59.5 35.8 54.5 38'}
          fill="none"
          stroke={palette.hairMain}
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Mouth & Lip Shading */}
        <path
          d={elo >= 1500 ? 'M43 56.5 Q50 58.5 57 55.5' : 'M43 55.5 Q50 60 57 55.5'}
          fill="none"
          stroke="#7c2d12"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M46 59.5 Q50 60.8 54 59.5" fill="none" stroke={palette.skinShadow} strokeWidth="1.4" strokeLinecap="round" />

        {/* Sculpted Hair & Tier Accessories */}
        {palette.style === 'cap' && (
          <g>
            <path d="M29 35 C29 17, 71 17, 71 35 C63 30, 37 30, 29 35 Z" fill="#eab308" />
            <path d="M34 31 L76 33 C77 35, 74 37, 68 36 L34 34 Z" fill="#ca8a04" />
          </g>
        )}

        {palette.style === 'headset' && (
          <g>
            <path d="M29 36 C29 17, 71 17, 71 36 C63 27, 45 26, 29 36 Z" fill={`url(#hair_${uid})`} />
            <path d="M25 42 C25 14, 75 14, 75 42" fill="none" stroke="#334155" strokeWidth="4.5" />
            <rect x="21" y="37" width="7" height="16" rx="3.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
            <rect x="72" y="37" width="7" height="16" rx="3.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          </g>
        )}

        {palette.style === 'glasses' && (
          <g>
            <path d="M29 36 C28 16, 72 16, 71 36 C64 26, 38 25, 29 36 Z" fill={`url(#hair_${uid})`} />
            <rect x="33.5" y="39.5" width="13.5" height="8.5" rx="2.5" fill="#ffffff" fillOpacity="0.12" stroke="#1e1b4b" strokeWidth="2" />
            <rect x="53" y="39.5" width="13.5" height="8.5" rx="2.5" fill="#ffffff" fillOpacity="0.12" stroke="#1e1b4b" strokeWidth="2" />
            <line x1="47" y1="43" x2="53" y2="43" stroke="#1e1b4b" strokeWidth="2" />
          </g>
        )}

        {(palette.style === 'casual' || palette.style === 'blazer' || palette.style === 'master') && (
          <path
            d="M28 38 C27 16, 73 15, 72 38 C68 27, 56 24, 45 27 C37 29, 32 32, 28 38 Z"
            fill={`url(#hair_${uid})`}
          />
        )}

        {palette.style === 'grandmaster' && (
          <g>
            <path d="M28 37 C28 16, 72 16, 72 37 C64 26, 36 26, 28 37 Z" fill={`url(#hair_${uid})`} />
            <polygon points="34,22 39,11 46,18 50,9 54,18 61,11 66,22" fill="#f7c631" stroke="#b45309" strokeWidth="1" />
          </g>
        )}
      </svg>
    </div>
  );
}