import { supabase } from './supabase';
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
  const [titleChoice, setTitleChoice] = useState('NM');
  const [fedId, setFedId] = useState('');
  const [titleNotes, setTitleNotes] = useState('');
  const [proofDataUrl, setProofDataUrl] = useState('');
  const [titleStatus, setTitleStatus] = useState('');
  const [submittingTitle, setSubmittingTitle] = useState(false);

  const handleProofUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setProofDataUrl(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitTitleApp = async (e) => {
    e.preventDefault();
    if (!user || submittingTitle) return;
    if (!proofDataUrl) {
      setTitleStatus('Please attach a photo of your certificate or federation profile.');
      return;
    }
    setSubmittingTitle(true);
    setTitleStatus('');
    const uname = profile?.username || user.email?.split('@')[0] || 'Player';
    const { error } = await supabase.from('title_applications').insert({
      user_id: user.id,
      username: uname,
      requested_title: titleChoice,
      federation_id: fedId.trim().slice(0, 40),
      notes: titleNotes.trim().slice(0, 300),
      proof_image: proofDataUrl,
      status: 'pending',
    });
    if (!error) {
      setTitleStatus('✅ Application sent to Mods! You will receive an Inbox notification once reviewed.');
      setFedId('');
      setTitleNotes('');
      setProofDataUrl('');
    } else {
      setTitleStatus(error.message || 'Could not submit application.');
    }
    setSubmittingTitle(false);
  };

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
              {user && (
          <div style={{ marginTop: 14, padding: 14, background: '#1f1e1b', border: '1px solid #45423d', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 900, fontSize: 14, color: '#f7c631' }}>🏅 Official Chess Title Verification</span>
              {profile?.title && (
                <span style={{ background: '#ca3431', color: '#fff', fontSize: 11, fontWeight: 900, padding: '2px 7px', borderRadius: 4 }}>
                  Verified: {profile.title}
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: '#9b9892' }}>
              Apply for GM, IM, FM, CM, NM, or Women's titles by uploading a photo of your FIDE / national federation proof for Mods to review.
            </div>

            {titleStatus && (
              <div style={{ fontSize: 12, fontWeight: 800, color: titleStatus.startsWith('✅') ? '#81b64c' : '#ff6b6b' }}>
                {titleStatus}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={titleChoice}
                onChange={(e) => setTitleChoice(e.target.value)}
                style={{ padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#f7c631', fontWeight: 900, fontSize: 12 }}
              >
                {['GM', 'IM', 'FM', 'CM', 'NM', 'WGM', 'WIM', 'WFM', 'WCM'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                value={fedId}
                onChange={(e) => setFedId(e.target.value)}
                placeholder="FIDE / USCF ID (optional)"
                style={{ flex: 1, minWidth: 140, padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
              />
            </div>

            <input
              value={titleNotes}
              onChange={(e) => setTitleNotes(e.target.value)}
              placeholder="Notes for staff (optional)..."
              style={{ padding: '8px 10px', borderRadius: 6, background: '#262522', border: '1px solid #45423d', color: '#fff', fontSize: 12 }}
            />

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: '#262522', border: '1px dashed #81b64c', borderRadius: 8, padding: '9px 12px', cursor: 'pointer', fontSize: 12, fontWeight: 800, color: '#81b64c' }}>
              <span>{proofDataUrl ? '✅ Photo Attached (Click to replace)' : '📷 Upload Verification Photo (Certificate / ID)'}</span>
              <input type="file" accept="image/*" onChange={handleProofUpload} style={{ display: 'none' }} />
            </label>

            {proofDataUrl && (
              <img src={proofDataUrl} alt="Title proof preview" style={{ maxHeight: 130, objectFit: 'contain', borderRadius: 6, border: '1px solid #45423d', background: '#141311' }} />
            )}

            <button
              type="button"
              onClick={handleSubmitTitleApp}
              disabled={submittingTitle}
              style={{ background: '#f7c631', color: '#1f1e1b', border: 'none', borderRadius: 7, padding: '9px 14px', fontWeight: 900, fontSize: 13, cursor: 'pointer' }}
            >
              {submittingTitle ? 'Submitting...' : '🏅 Submit Title Application to Mods'}
            </button>
          </div>
        )}
</div>
    </div>
  );
}
