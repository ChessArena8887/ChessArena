import { useState } from 'react';

const BOT_IMAGE_MAP = {
  martin: '/bots/martin.png',
  elena: '/bots/elena.png',
  liam: '/bots/liam.png',
  sophia: '/bots/sophia.png',
  magnus_bot: '/bots/magnus_bot.png',
};

export default function BotAvatar({ bot, size = 44 }) {
  const [imgFailed, setImgFailed] = useState(false);
  const id = String(bot?.id || '').toLowerCase();
  const src = BOT_IMAGE_MAP[id];

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.2),
        background: '#262522',
        border: id === 'magnus_bot' ? '1.5px solid #81b64c' : '1px solid #3a3834',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
      }}
    >
      {src && !imgFailed ? (
        <img
          src={src}
          alt={bot?.name || 'Bot'}
          onError={() => setImgFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <span style={{ fontSize: Math.round(size * 0.56) }}>{bot?.avatar || '🤖'}</span>
      )}
    </div>
  );
}