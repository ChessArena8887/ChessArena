import { useState } from 'react';

const BOT_PORTRAITS = {
  martin: 'https://dicebear.com',
  elena: 'https://dicebear.com',
  liam: 'https://dicebear.com',
  sophia: 'https://dicebear.com',
  magnus_bot: 'https://robohash.org',
};

export default function BotAvatar({ bot, size = 44 }) {
  const [failed, setFailed] = useState(false);
  const id = String(bot?.id || '').toLowerCase();
  const elo = Number(bot?.elo) || 800;

  const fallbackKey =
    id in BOT_PORTRAITS
      ? id
      : elo <= 350
        ? 'martin'
        : elo <= 650
          ? 'elena'
          : elo <= 950
            ? 'liam'
            : elo <= 1300
              ? 'sophia'
              : 'magnus_bot';

  const imgSrc = BOT_PORTRAITS[fallbackKey];

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.2),
        background: '#262522',
        border: fallbackKey === 'magnus_bot' ? '1.5px solid #81b64c' : '1px solid #3a3834',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
      }}
    >
      {!failed ? (
        <img
          src={imgSrc}
          alt={bot?.name || 'Bot'}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <span style={{ fontSize: Math.round(size * 0.55) }}>{bot?.avatar || '🤖'}</span>
      )}
    </div>
  );
}