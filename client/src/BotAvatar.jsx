export default function BotAvatar({ bot, size = 44 }) {
  const uid = String(bot?.id || bot?.name || 'bot').replace(/[^a-zA-Z0-9]/g, '');
  const elo = Number(bot?.elo) || 800;

  // Original ChessArena stylized 3/4-view illustrated characters
  let char = {
    skin: '#f6c3a4',
    skinShade: '#e39e7a',
    noseShade: '#df8a68',
    hair: '#3a3532',
    hairLight: '#524b47',
    sweater: '#5c3420',
    sweaterRib: '#462616',
    beard: true,
    glasses: false,
    headband: false,
    crown: false,
    hairStyle: 'curly',
  };

  if (elo <= 400) {
    // Warm bearded beginner in brown knit turtleneck (inspired by your reference style)
    char = {
      skin: '#f7c5a6',
      skinShade: '#e29f7c',
      noseShade: '#dd8562',
      hair: '#363230',
      hairLight: '#4e4845',
      sweater: '#5c331e',
      sweaterRib: '#452414',
      beard: true,
      glasses: false,
      headband: false,
      crown: false,
      hairStyle: 'wavy_receding',
    };
  } else if (elo <= 750) {
    // Energetic young tactician with swept auburn hair & teal crewneck
    char = {
      skin: '#f2be9c',
      skinShade: '#d9966e',
      noseShade: '#d67e5c',
      hair: '#8a3b1b',
      hairLight: '#ab4e28',
      sweater: '#1e5c6b',
      sweaterRib: '#154450',
      beard: false,
      glasses: false,
      headband: true,
      crown: false,
      hairStyle: 'swept',
    };
  } else if (elo <= 1100) {
    // Thoughtful analyst with thick round glasses & olive turtleneck
    char = {
      skin: '#dfa27c',
      skinShade: '#be7d58',
      noseShade: '#b86845',
      hair: '#222021',
      hairLight: '#3a3739',
      sweater: '#3f5732',
      sweaterRib: '#2e4024',
      beard: false,
      glasses: true,
      headband: false,
      crown: false,
      hairStyle: 'pompadour',
    };
  } else if (elo <= 1450) {
    // Seasoned club veteran with silver-streaked beard & burgundy sweater
    char = {
      skin: '#f0bfa0',
      skinShade: '#d49572',
      noseShade: '#cf7d5c',
      hair: '#4a4e54',
      hairLight: '#737982',
      sweater: '#6b2432',
      sweaterRib: '#4f1823',
      beard: true,
      glasses: false,
      headband: false,
      crown: false,
      hairStyle: 'full_wave',
    };
  } else if (elo <= 1850) {
    // Sharp tournament contender in navy turtleneck & dark swept hair
    char = {
      skin: '#c48660',
      skinShade: '#9e623f',
      noseShade: '#995232',
      hair: '#171617',
      hairLight: '#2e2c2e',
      sweater: '#223354',
      sweaterRib: '#16223b',
      beard: false,
      glasses: true,
      headband: false,
      crown: false,
      hairStyle: 'swept',
    };
  } else {
    // Grandmaster Boss in charcoal turtleneck, white beard & subtle gold crown
    char = {
      skin: '#e8baa0',
      skinShade: '#c79072',
      noseShade: '#c27a5b',
      hair: '#d4d4d8',
      hairLight: '#f4f4f5',
      sweater: '#2c302b',
      sweaterRib: '#1c1f1b',
      beard: true,
      glasses: false,
      headband: false,
      crown: true,
      hairStyle: 'full_wave',
    };
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.2),
        background: '#262522',
        border: elo >= 1900 ? '1.5px solid #f7c631' : '1px solid #3a3834',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
        <defs>
          <linearGradient id={`skin34_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={char.skin} />
            <stop offset="100%" stopColor={char.skinShade} />
          </linearGradient>
          <linearGradient id={`beard34_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={char.hairLight} />
            <stop offset="100%" stopColor={char.hair} />
          </linearGradient>
        </defs>

        {/* Clean dark charcoal backdrop */}
        <rect width="100" height="100" fill="#262522" />

        {/* Knit Sweater / Shoulders (3/4 angle) */}
        <path d="M14 100 C16 80, 32 74, 52 74 C72 74, 84 82, 86 100 Z" fill={char.sweater} />
        {/* Ribbed Turtleneck Collar */}
        <path d="M36 69 L63 66 L66 78 C55 82, 42 82, 34 78 Z" fill={char.sweaterRib} />
        <line x1="42" y1="69" x2="41" y2="79" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.8" />
        <line x1="49" y1="68" x2="49" y2="80" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.8" />
        <line x1="56" y1="67" x2="57" y2="79" stroke="#000000" strokeOpacity="0.22" strokeWidth="1.8" />

        {/* Neck (angled slightly left for 3/4 perspective) */}
        <path d="M39 55 L61 52 L63 68 C54 71, 44 71, 38 69 Z" fill={`url(#skin34_${uid})`} />

        {/* Back Hair Silhouette */}
        {char.hairStyle === 'wavy_receding' && (
          <path
            d="M40 20 C42 14, 52 14, 56 17 C63 16, 70 21, 69 27 C73 30, 72 37, 67 40 C69 44, 66 49, 62 50 L56 32 L38 26 Z"
            fill={char.hairLight}
          />
        )}
        {char.hairStyle === 'swept' && (
          <path
            d="M31 32 C28 19, 44 12, 62 17 C71 20, 73 31, 67 42 L58 31 L34 32 Z"
            fill={char.hairLight}
          />
        )}
        {char.hairStyle === 'pompadour' && (
          <path
            d="M30 33 C25 18, 41 10, 58 14 C69 17, 73 28, 67 42 L57 30 L33 33 Z"
            fill={char.hairLight}
          />
        )}
        {char.hairStyle === 'full_wave' && (
          <path
            d="M30 34 C28 16, 48 12, 64 18 C73 22, 73 34, 67 44 L57 31 L33 34 Z"
            fill={char.hairLight}
          />
        )}

        {/* 3/4 Sculpted Head */}
        <path
          d="M36 24 C42 18, 59 20, 63 31 L63 51 C61 61, 49 65, 41 62 C34 59, 32 49, 34 38 C34 31, 34 27, 36 24 Z"
          fill={`url(#skin34_${uid})`}
        />

        {/* Sideburn Hair */}
        <path d="M58 32 L64 31 L64 47 L57 48 Z" fill={char.hair} />

        {/* Right Ear (prominent in 3/4 view) */}
        <ellipse cx="64.5" cy="47.5" rx="4.6" ry="5.5" fill={char.skin} />
        <path d="M63 45.5 Q66 47.5 63.5 50" fill="none" stroke={char.skinShade} strokeWidth="1.6" strokeLinecap="round" />

        {/* Bold Stylized Eyebrows */}
        <path d="M33 34.5 Q37.5 32 41.5 34.5 L41 38.5 Q37 37.5 33 38.5 Z" fill={char.hair} />
        <path d="M45.5 34.5 Q51.5 32 56.5 35 L56 39 Q51 37.8 45.5 38.5 Z" fill={char.hair} />

        {/* Expressive 3/4 Eyes */}
        <ellipse cx="37.5" cy="42" rx="3.4" ry="2.7" fill="#ffffff" />
        <circle cx="38.2" cy="42" r="1.8" fill="#1c1917" />
        <circle cx="38.7" cy="41.3" r="0.6" fill="#ffffff" />

        <ellipse cx="50" cy="42.5" rx="3.8" ry="2.9" fill="#ffffff" />
        <circle cx="50.7" cy="42.5" r="2.0" fill="#1c1917" />
        <circle cx="51.3" cy="41.8" r="0.65" fill="#ffffff" />

        {/* Optional Glasses */}
        {char.glasses && (
          <g fill="none" stroke="#18181b" strokeWidth="2.1">
            <rect x="32.5" y="38.5" width="10" height="7.5" rx="2.5" />
            <rect x="44.8" y="38.8" width="11" height="7.8" rx="2.5" />
            <line x1="42.5" y1="42" x2="44.8" y2="42" />
            <line x1="55.8" y1="42" x2="62" y2="41" />
          </g>
        )}

        {/* Prominent Rosy 3/4 Nose */}
        <path
          d="M41 40 L36.5 49.5 C35.5 51.5, 38.5 53, 42.5 51.5"
          fill={char.noseShade}
          opacity="0.72"
        />

        {/* Mouth / Smile (when clean-shaven) */}
        {!char.beard && (
          <path d="M39 55.5 Q45 58.5 51 55" fill="none" stroke="#7c2d12" strokeWidth="2.1" strokeLinecap="round" />
        )}

        {/* Sculpted Full Beard & Mustache */}
        {char.beard && (
          <g>
            {/* Beard Base */}
            <path
              d="M35 49 L58 46 L62 47 C62 56, 58 64, 52 65 C49 67, 45 67, 42 64 C38 66, 34 64, 33 59 Z"
              fill={`url(#beard34_${uid})`}
            />
            {/* Friendly White Smile Inside Beard */}
            <path d="M39.5 54.5 Q45.5 58 51.5 52.5" fill="none" stroke="#f8fafc" strokeWidth="2.1" strokeLinecap="round" />
            {/* Voluminous Mustache Left & Right */}
            <path
              d="M41 49.5 C36 47.5, 29 50, 27 56 C26 60, 29 63, 33 61 C36 65, 41 64, 41 59 Z"
              fill={char.hair}
            />
            <path
              d="M40 49.5 C44 48, 49 48.5, 52 50.5 C48 52.5, 43 52.5, 40 51 Z"
              fill={char.hair}
            />
          </g>
        )}

        {/* Optional Headband or Crown */}
        {char.headband && (
          <path d="M33 28 Q48 25 63 30" fill="none" stroke="#81b64c" strokeWidth="3.5" strokeLinecap="round" />
        )}
        {char.crown && (
          <polygon points="36,21 39,13 45,18 49,11 53,18 59,13 61,21" fill="#f7c631" stroke="#92400e" strokeWidth="1" />
        )}
      </svg>
    </div>
  );
}