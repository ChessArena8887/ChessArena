export default function BotAvatar({ bot, size = 44 }) {
  const id = String(bot?.id || '').toLowerCase();
  const elo = Number(bot?.elo) || 800;

  // Pick unique character palette & accessories by bot tier / id
  let bg = '#3b82f6';
  let shirt = '#1d4ed8';
  let skin = '#f5c29b';
  let hair = '#292524';
  let accessory = 'none'; // 'headphones' | 'glasses' | 'visor' | 'crown' | 'hoodie' | 'visor_pro'

  if (elo <= 400) {
    bg = '#65a30d'; shirt = '#3f6212'; skin = '#fcd34d'; hair = '#78350f'; accessory = 'cap';
  } else if (elo <= 750) {
    bg = '#0284c7'; shirt = '#0369a1'; skin = '#f5c29b'; hair = '#1e293b'; accessory = 'headphones';
  } else if (elo <= 1100) {
    bg = '#7c3aed'; shirt = '#5b21b6'; skin = '#e0a982'; hair = '#18181b'; accessory = 'glasses';
  } else if (elo <= 1450) {
    bg = '#d97706'; shirt = '#92400e'; skin = '#f3bfa0'; hair = '#451a03'; accessory = 'hoodie';
  } else if (elo <= 1850) {
    bg = '#dc2626'; shirt = '#7f1d1d'; skin = '#d69e76'; hair = '#09090b'; accessory = 'visor';
  } else {
    bg = '#18181b'; shirt = '#27272a'; skin = '#e2e8f0'; hair = '#81b64c'; accessory = 'crown';
  }

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.2),
        background: `linear-gradient(145deg, ${bg}, #181715)`,
        border: elo >= 1900 ? '1.5px solid #f7c631' : '1px solid rgba(255,255,255,0.14)',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 3px 8px rgba(0,0,0,0.35)',
      }}
    >
      <svg viewBox="0 0 64 64" width={size} height={size}>
        {/* Shoulders / Jersey */}
        <path d="M10 64 C10 49, 54 49, 54 64 Z" fill={shirt} />
        <path d="M26 49 L32 57 L38 49 Z" fill="#ffffff" opacity="0.22" />

        {/* Neck & Head */}
        <rect x="27" y="38" width="10" height="11" rx="4" fill={skin} />
        <rect x="20" y="16" width="24" height="26" rx="11" fill={skin} />

        {/* Hair / Headgear */}
        {accessory === 'cap' && (
          <>
            <path d="M19 22 C19 11, 45 11, 45 22 Z" fill="#facc15" />
            <rect x="19" y="20" width="32" height="4" rx="2" fill="#eab308" />
          </>
        )}
        {accessory === 'headphones' && (
          <>
            <path d="M18 25 C18 12, 46 12, 46 25" fill="none" stroke="#e2e8f0" strokeWidth="4" />
            <rect x="15" y="22" width="5" height="12" rx="2.5" fill="#38bdf8" />
            <rect x="44" y="22" width="5" height="12" rx="2.5" fill="#38bdf8" />
            <path d="M20 21 C22 14, 42 14, 44 21 Z" fill={hair} />
          </>
        )}
        {accessory === 'glasses' && (
          <>
            <path d="M19 22 C19 11, 45 11, 45 22 C41 18, 23 18, 19 22 Z" fill={hair} />
            <rect x="21" y="24" width="9" height="7" rx="2" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
            <rect x="34" y="24" width="9" height="7" rx="2" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.5" />
            <line x1="30" y1="27" x2="34" y2="27" stroke="#e2e8f0" strokeWidth="1.5" />
          </>
        )}
        {accessory === 'hoodie' && (
          <path d="M16 28 C16 11, 48 11, 48 28 L46 44 L42 44 L42 24 C42 17, 22 17, 22 24 L22 44 L18 44 Z" fill="#b45309" />
        )}
        {accessory === 'visor' && (
          <>
            <path d="M19 21 C19 11, 45 11, 45 21 Z" fill={hair} />
            <rect x="20" y="24" width="24" height="6" rx="3" fill="#ef4444" />
            <rect x="22" y="25.5" width="20" height="2.5" rx="1" fill="#fca5a5" />
          </>
        )}
        {accessory === 'crown' && (
          <>
            <polygon points="20,17 23,8 29,14 32,6 35,14 41,8 44,17" fill="#f7c631" />
            <rect x="21" y="24" width="22" height="5" rx="2.5" fill="#81b64c" />
          </>
        )}

        {/* Eyes (when not covered by visor/glasses) */}
        {accessory !== 'glasses' && accessory !== 'visor' && accessory !== 'crown' && (
          <>
            <circle cx="26.5" cy="27.5" r="2.1" fill="#18181b" />
            <circle cx="37.5" cy="27.5" r="2.1" fill="#18181b" />
            <circle cx="27.2" cy="26.8" r="0.7" fill="#ffffff" />
            <circle cx="38.2" cy="26.8" r="0.7" fill="#ffffff" />
          </>
        )}

        {/* Confident Expression */}
        <path
          d={elo >= 1500 ? 'M27 35 Q32 37 37 34' : 'M27 34 Q32 38 37 34'}
          fill="none"
          stroke={elo >= 1900 ? '#81b64c' : '#7c2d12'}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}