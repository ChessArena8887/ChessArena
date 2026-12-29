import { useState, useRef } from 'react';

const AVATAR_PRESETS = ['♟', '♞', '♝', '♜', '♛', '♚', '🦊', '🦁', '🐉', '🦅', '🤖', '🔥'];

const COUNTRY_OPTIONS = [
  { flag: '🇺🇸', name: 'United States' },
  { flag: '🇬🇧', name: 'United Kingdom' },
  { flag: '🇨🇦', name: 'Canada' },
  { flag: '🇦🇺', name: 'Australia' },
  { flag: '🇩🇪', name: 'Germany' },
  { flag: '🇫🇷', name: 'France' },
  { flag: '🇪🇸', name: 'Spain' },
  { flag: '🇮🇹', name: 'Italy' },
  { flag: '🇧🇷', name: 'Brazil' },
  { flag: '🇲🇽', name: 'Mexico' },
  { flag: '🇮🇳', name: 'India' },
  { flag: '🇯🇵', name: 'Japan' },
  { flag: '🇰🇷', name: 'South Korea' },
  { flag: '🇳🇴', name: 'Norway' },
  { flag: '🇵🇭', name: 'Philippines' },
  { flag: '🌍', name: 'Global' },
];

export default function SettingsModal({
  user,
  profile,
  soundOn,
  onToggleSound,
  focusMode,
  onToggleFocusMode,
  onOpenSupport,
  onSaveProfile,
  onClose,
}) {
  const defaultName = profile?.username || user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Player';
  const [username, setUsername] = useState(defaultName);
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url || '♟');
  const [country, setCountry] = useState(profile?.country || '🇺🇸');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const fileInputRef = useRef(null);

  const isCustomImage = avatarUrl.startsWith('data:') || avatarUrl.startsWith('http');

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 128;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        setAvatarUrl(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user || !onSaveProfile) return;
    setSaving(true);
    setSavedMsg('');
    await onSaveProfile({
      username: username.trim() || defaultName,
      avatar_url: avatarUrl,
      country,
    });
    setSaving(false);
    setSavedMsg('✓ Saved!');
    setTimeout(() => setSavedMsg(''), 2000);
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 55, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 460, maxHeight: '90vh', overflowY: 'auto', padding: 24, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>⚙️ Settings</h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#9b9892', fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#302e2b', padding: '12px 14px', borderRadius: 8 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>🔊 Sound Effects</div>
              <div style={{ fontSize: 12, color: '#9b9892' }}>Move, capture, check & game-over audio</div>
            </div>
            <button
              type="button"
              onClick={onToggleSound}
              style={{
                background: soundOn ? '#81b64c' : '#262522',
                color: '#fff',
                border: '1px solid #45423d',
                borderRadius: 6,
                padding: '7px 14px',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {soundOn ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#302e2b', padding: '12px 14px', borderRadius: 8 }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>🎯 Focus Mode</div>
              <div style={{ fontSize: 12, color: '#9b9892' }}>Hide opponent's name, rating & avatar during games</div>
            </div>
            <button
              type="button"
              onClick={onToggleFocusMode}
              style={{
                background: focusMode ? '#81b64c' : '#262522',
                color: '#fff',
                border: '1px solid #45423d',
                borderRadius: 6,
                padding: '7px 14px',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {focusMode ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#302e2b', padding: '12px 14px', borderRadius: 8, border: '1px solid #3b82f6' }}>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14 }}>🤖 ChessArena Support AI</div>
              <div style={{ fontSize: 12, color: '#9b9892' }}>Get instant AI help or transfer to a live Mod / Rep</div>
            </div>
            <button
              type="button"
              onClick={onOpenSupport}
              style={{
                background: '#3b82f6',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                padding: '7px 12px',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              💬 Ask AI
            </button>
          </div>
        </div>

        {user ? (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#81b64c', letterSpacing: '0.04em' }}>
              PROFILE CUSTOMIZATION
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: '#302e2b', padding: 12, borderRadius: 8 }}>
              <div style={{ width: 54, height: 54, borderRadius: 10, background: '#81b64c', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, overflow: 'hidden', flexShrink: 0 }}>
                {isCustomImage ? (
                  <img src={avatarUrl} alt="Avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span>{avatarUrl}</span>
                )}
              </div>
              <div style={{ flex: 1 }}>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{ background: '#262522', color: '#fff', border: '1px solid #45423d', borderRadius: 6, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  📷 Upload Custom Photo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
                <div style={{ fontSize: 11, color: '#9b9892', marginTop: 4 }}>Or choose an icon below</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6 }}>
              {AVATAR_PRESETS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setAvatarUrl(icon)}
                  style={{
                    padding: '8px 0',
                    fontSize: 20,
                    borderRadius: 8,
                    background: avatarUrl === icon ? '#363d2e' : '#302e2b',
                    border: avatarUrl === icon ? '2px solid #81b64c' : '1px solid #45423d',
                    cursor: 'pointer',
                  }}
                >
                  {icon}
                </button>
              ))}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#bab8b2', marginBottom: 5 }}>
                Username
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                maxLength={24}
                placeholder="Your ChessArena username"
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 14 }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#bab8b2', marginBottom: 5 }}>
                Country Flag
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 14 }}
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.name} value={c.flag}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="submit"
                disabled={saving}
                style={{ flex: 1, padding: '12px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 800, cursor: 'pointer' }}
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
              {savedMsg && <span style={{ color: '#81b64c', fontWeight: 800, fontSize: 13 }}>{savedMsg}</span>}
            </div>
          </form>
        ) : (
          <div style={{ background: '#302e2b', padding: 14, borderRadius: 8, textAlign: 'center', fontSize: 13, color: '#bab8b2' }}>
            Log in or sign up to customize your username, avatar, and country flag.
          </div>
        )}
      </div>
    </div>
  );
}
