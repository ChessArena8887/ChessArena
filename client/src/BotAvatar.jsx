export default function BotAvatar({ bot, size = 44 }) {
  const id = String(bot?.id || '').toLowerCase();
  const elo = Number(bot?.elo) || 800;

  const renderCharacter = () => {
    // 1. MARTIN (250) — Warm bearded beginner in brown knit sweater & green collar
    if (id === 'martin' || elo <= 350) {
      return (
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#252822" />
          {/* Cozy Brown Knit Sweater */}
          <path d="M12 100 C15 78, 32 73, 52 73 C72 73, 85 80, 88 100 Z" fill="#6b3e26" />
          <path d="M35 68 L63 66 L66 78 C54 83, 42 83, 33 78 Z" fill="#4e2b18" />
          {/* Neck */}
          <path d="M39 54 L60 52 L62 68 C53 71, 44 71, 38 68 Z" fill="#e8a882" />
          {/* Wavy Dark Hair */}
          <path d="M36 22 C40 14, 54 14, 59 18 C66 17, 72 23, 70 30 C74 34, 72 41, 67 44 L58 32 L36 27 Z" fill="#473c38" />
          {/* 3/4 Face */}
          <path d="M35 24 C42 18, 59 20, 63 31 L63 51 C60 61, 49 65, 41 62 C34 59, 32 49, 34 38 Z" fill="#f7c5a6" />
          {/* Ear */}
          <ellipse cx="64.5" cy="47" rx="4.5" ry="5.5" fill="#f2b694" />
          {/* Thick Friendly Brows */}
          <path d="M33 34 Q37.5 31.5 41.5 34 L41 38 Q37 37 33 38 Z" fill="#332b28" />
          <path d="M45.5 34 Q51.5 31.5 56.5 34.5 L56 38.5 Q51 37.5 45.5 38.5 Z" fill="#332b28" />
          {/* Eyes */}
          <ellipse cx="37.5" cy="41.8" rx="3.4" ry="2.7" fill="#fff" />
          <circle cx="38.2" cy="41.8" r="1.8" fill="#1c1917" />
          <ellipse cx="50" cy="42.2" rx="3.7" ry="2.9" fill="#fff" />
          <circle cx="50.7" cy="42.2" r="2" fill="#1c1917" />
          {/* Rosy Nose */}
          <path d="M41 40 L36.5 49.5 C35.5 51.5, 38.5 53, 42.5 51.5" fill="#de8664" opacity="0.78" />
          {/* Full Beard & Big Smile */}
          <path d="M35 49 L62 47 C62 57, 57 65, 50 66 C44 67, 36 65, 33 59 Z" fill="#3b322e" />
          <path d="M39.5 54.5 Q45.5 58.5 51.5 52.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M41 49.5 C35 47.5, 29 50.5, 27.5 56 C26.5 60, 30 62.5, 34 60.5 C37 64, 41 63, 41 58 Z" fill="#2e2623" />
        </svg>
      );
    }

    // 2. ELENA (550) — Young woman with chestnut wavy hair, hoop earrings & coral cardigan
    if (id === 'elena' || elo <= 650) {
      return (
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#292226" />
          {/* Long Wavy Chestnut Back Hair */}
          <path d="M29 34 C26 18, 46 12, 63 18 C74 23, 76 48, 72 72 L27 72 C24 55, 26 43, 29 34 Z" fill="#5c2c1d" />
          {/* Coral Cardigan & Cream Top */}
          <path d="M14 100 C17 79, 33 74, 50 74 C67 74, 83 79, 86 100 Z" fill="#d9534f" />
          <polygon points="39,74 50,94 61,74" fill="#fef3c7" />
          {/* Slender Neck */}
          <path d="M42 56 L58 56 L59 75 L41 75 Z" fill="#eab38f" />
          {/* Face */}
          <path d="M33 34 C33 20, 67 20, 67 34 L65 49 C63 59, 55 64, 49 64 C43 64, 35 59, 34 49 Z" fill="#f9cfb2" />
          {/* Gold Hoop Earring */}
          <circle cx="66.5" cy="51" r="4.2" fill="none" stroke="#f7c631" strokeWidth="1.8" />
          {/* Swept Front Hair Bangs */}
          <path d="M31 39 C31 19, 68 17, 68 38 C62 27, 48 25, 39 31 C35 33, 33 36, 31 39 Z" fill="#7c3a27" />
          {/* Eyebrows & Lashes */}
          <path d="M36.5 37.5 Q41 35.5 45 37.5" fill="none" stroke="#4a2216" strokeWidth="2" strokeLinecap="round" />
          <path d="M53 37.5 Q57.5 35.5 62 37.5" fill="none" stroke="#4a2216" strokeWidth="2" strokeLinecap="round" />
          {/* Warm Hazel Eyes */}
          <ellipse cx="41" cy="42.5" rx="3.8" ry="2.9" fill="#fff" />
          <circle cx="41.2" cy="42.5" r="2.1" fill="#6b4423" />
          <circle cx="41.8" cy="41.8" r="0.7" fill="#fff" />
          <ellipse cx="57" cy="42.5" rx="3.8" ry="2.9" fill="#fff" />
          <circle cx="56.8" cy="42.5" r="2.1" fill="#6b4423" />
          <circle cx="57.4" cy="41.8" r="0.7" fill="#fff" />
          {/* Soft Nose & Rosy Smile */}
          <path d="M48.5 42 L47 49.5 L50.5 50.5" fill="none" stroke="#d99470" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M43 55 Q49 59.5 55 55" fill="none" stroke="#b93848" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
    }

    // 3. LIAM (850) — Teen gamer with messy sandy hair, freckles, teal hoodie & neck headphones
    if (id === 'liam' || elo <= 950) {
      return (
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#1e262c" />
          {/* Teal & Navy Hoodie */}
          <path d="M13 100 C16 78, 33 73, 50 73 C67 73, 84 78, 87 100 Z" fill="#0f766e" />
          <path d="M35 73 Q50 86 65 73" fill="none" stroke="#134e4a" strokeWidth="4" />
          {/* Hoodie Strings */}
          <line x1="43" y1="78" x2="42" y2="93" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" />
          <line x1="57" y1="78" x2="58" y2="93" stroke="#e2e8f0" strokeWidth="2" strokeLinecap="round" />
          {/* Over-Ear Headphones Resting Around Neck */}
          <rect x="31" y="69" width="10" height="13" rx="4" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          <rect x="59" y="69" width="10" height="13" rx="4" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
          {/* Neck */}
          <path d="M41 56 L59 56 L60 74 L40 74 Z" fill="#e5ab84" />
          {/* Face */}
          <path d="M32 34 C32 21, 68 21, 68 34 L66 49 C64 59, 56 64, 50 64 C44 64, 36 59, 34 49 Z" fill="#f7c8a6" />
          {/* Messy Spiky Sandy-Blonde Hair */}
          <path d="M29 36 C28 24, 35 15, 43 17 L47 11 L53 16 L60 12 L64 19 C71 21, 73 29, 70 37 C63 28, 37 28, 29 36 Z" fill="#c28540" />
          {/* Eyebrows & Blue Eyes */}
          <path d="M36 37.5 Q40.5 35.5 45 37.5" fill="none" stroke="#855322" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M55 37.5 Q59.5 35.5 64 37.5" fill="none" stroke="#855322" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="40.5" cy="42.5" rx="3.8" ry="2.9" fill="#fff" />
          <circle cx="40.8" cy="42.5" r="2.1" fill="#0284c7" />
          <circle cx="41.4" cy="41.8" r="0.7" fill="#fff" />
          <ellipse cx="59.5" cy="42.5" rx="3.8" ry="2.9" fill="#fff" />
          <circle cx="59.2" cy="42.5" r="2.1" fill="#0284c7" />
          <circle cx="59.8" cy="41.8" r="0.7" fill="#fff" />
          {/* Subtle Freckles */}
          <circle cx="37" cy="48" r="0.8" fill="#c47d54" />
          <circle cx="40" cy="49" r="0.8" fill="#c47d54" />
          <circle cx="60" cy="49" r="0.8" fill="#c47d54" />
          <circle cx="63" cy="48" r="0.8" fill="#c47d54" />
          {/* Grin */}
          <path d="M43 54.5 Q50 59.5 57 54.5" fill="none" stroke="#7c2d12" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    }

    // 4. SOPHIA (1150) — Sharp scholar with high bun, round gold glasses & purple blazer
    if (id === 'sophia' || elo <= 1300) {
      return (
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
          <rect width="100" height="100" fill="#231f2b" />
          {/* High Hair Bun */}
          <circle cx="50" cy="14" r="10" fill="#1f1b24" />
          {/* Royal Purple Blazer & White Blouse */}
          <path d="M13 100 C16 78, 33 74, 50 74 C67 74, 84 78, 87 100 Z" fill="#5b21b6" />
          <polygon points="38,74 50,94 62,74" fill="#f8fafc" />
          <polygon points="37,74 44,91 50,86" fill="#4c1d95" />
          <polygon points="63,74 56,91 50,86" fill="#4c1d95" />
          {/* Neck */}
          <path d="M42 56 L58 56 L59 75 L41 75 Z" fill="#c98e6b" />
          {/* Face */}
          <path d="M33 34 C33 20, 67 20, 67 34 L65 49 C63 59, 55 64, 50 64 C45 64, 37 59, 35 49 Z" fill="#dfa582" />
          {/* Sleek Parted Hair */}
          <path d="M31 38 C31 18, 69 18, 69 38 C63 26, 52 24, 45 27 C38 29, 34 33, 31 38 Z" fill="#1f1b24" />
          {/* Eyes */}
          <ellipse cx="41" cy="42.5" rx="3.7" ry="2.8" fill="#fff" />
          <circle cx="41.2" cy="42.5" r="2" fill="#312e81" />
          <ellipse cx="59" cy="42.5" rx="3.7" ry="2.8" fill="#fff" />
          <circle cx="58.8" cy="42.5" r="2" fill="#312e81" />
          {/* Round Gold-Rimmed Glasses */}
          <circle cx="41" cy="42.5" r="6.8" fill="none" stroke="#f7c631" strokeWidth="1.7" />
          <circle cx="59" cy="42.5" r="6.8" fill="none" stroke="#f7c631" strokeWidth="1.7" />
          <line x1="47.8" y1="42.5" x2="52.2" y2="42.5" stroke="#f7c631" strokeWidth="1.7" />
          {/* Confident Smirk */}
          <path d="M44 55.5 Q50.5 58 56 54.5" fill="none" stroke="#6b213a" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    }

    // 5. STOCKFISH LITE (1500+) — Sleek Futuristic Chess Automaton with Emerald Visor
    return (
      <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
        <defs>
          <linearGradient id="metalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#cbd5e1" />
            <stop offset="50%" stopColor="#64748b" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill="#181b18" />
        {/* Tactical Carbon Armor Shoulders */}
        <path d="M12 100 C15 77, 32 72, 50 72 C68 72, 85 77, 88 100 Z" fill="#1e293b" stroke="#81b64c" strokeWidth="1.2" />
        <polygon points="40,73 50,89 60,73" fill="#0f172a" />
        <circle cx="50" cy="81" r="3" fill="#81b64c" />
        {/* Mechanical Neck Pistons */}
        <rect x="42" y="57" width="16" height="16" rx="3" fill="#334155" />
        {/* Side Antenna Pods */}
        <rect x="24" y="34" width="6" height="18" rx="3" fill="#475569" stroke="#81b64c" strokeWidth="1" />
        <rect x="70" y="34" width="6" height="18" rx="3" fill="#475569" stroke="#81b64c" strokeWidth="1" />
        {/* Brushed Titanium Helmet / Head */}
        <path d="M30 30 C30 16, 70 16, 70 30 L68 50 C66 60, 57 65, 50 65 C43 65, 34 60, 32 50 Z" fill="url(#metalGrad)" />
        {/* Forehead Crest */}
        <polygon points="46,18 54,18 52,29 48,29" fill="#81b64c" />
        {/* Glowing Emerald Optic Visor */}
        <rect x="33" y="35" width="34" height="11" rx="5.5" fill="#090d0a" stroke="#81b64c" strokeWidth="1.5" />
        <rect x="37" y="39" width="10" height="3.5" rx="1.7" fill="#81b64c" />
        <rect x="53" y="39" width="10" height="3.5" rx="1.7" fill="#81b64c" />
        {/* Jawline Vent Grille */}
        <line x1="43" y1="56" x2="57" y2="56" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="45" y1="60" x2="55" y2="60" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.2),
        overflow: 'hidden',
        flexShrink: 0,
        border: id === 'magnus_bot' || elo >= 1450 ? '1.5px solid #81b64c' : '1px solid #3a3834',
        boxShadow: '0 3px 10px rgba(0,0,0,0.4)',
      }}
    >
      {renderCharacter()}
    </div>
  );
}