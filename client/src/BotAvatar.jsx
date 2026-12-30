import { useMemo } from 'react';
import { createAvatar } from '@dicebear/core';
import { avataaars, lorelei, bottts } from '@dicebear/collection';

export default function BotAvatar({ bot, size = 44 }) {
  const id = String(bot?.id || '').toLowerCase();
  const elo = Number(bot?.elo) || 800;

  const dataUri = useMemo(() => {
    if (id === 'magnus_bot' || elo >= 1450) {
      return createAvatar(bottts, {
        seed: 'StockfishLitePro',
        backgroundColor: ['1f2922'],
        baseColor: ['81b64c', '546e7a'],
      }).toDataUri();
    }

    if (id === 'elena' || (elo > 350 && elo <= 650)) {
      return createAvatar(lorelei, {
        seed: 'ElenaChess2026',
        backgroundColor: ['2c2228'],
      }).toDataUri();
    }

    if (id === 'sophia' || (elo > 950 && elo <= 1300)) {
      return createAvatar(lorelei, {
        seed: 'SophiaScholar99',
        backgroundColor: ['251f33'],
      }).toDataUri();
    }

    if (id === 'liam' || (elo > 650 && elo <= 950)) {
      return createAvatar(avataaars, {
        seed: 'LiamGamer77',
        backgroundColor: ['1e293b'],
      }).toDataUri();
    }

    // Martin (250)
    return createAvatar(avataaars, {
      seed: 'MartinFriendly250',
      backgroundColor: ['292522'],
    }).toDataUri();
  }, [id, elo]);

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
        boxShadow: '0 3px 10px rgba(0,0,0,0.45)',
      }}
    >
      <img
        src={dataUri}
        alt={bot?.name || 'Bot'}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    </div>
  );
}