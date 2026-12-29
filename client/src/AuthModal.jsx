import { useState } from 'react';
import { supabase } from './supabase';

const FLOATING_PIECES = [
  { icon: '♔', top: '8%', left: '7%', size: 46, delay: '0s', duration: '5.5s', color: '#ebecd0' },
  { icon: '♛', top: '14%', right: '9%', size: 52, delay: '0.8s', duration: '6.2s', color: '#81b64c' },
  { icon: '♞', bottom: '12%', left: '10%', size: 56, delay: '1.4s', duration: '5.8s', color: '#81b64c' },
  { icon: '♖', bottom: '16%', right: '8%', size: 44, delay: '0.4s', duration: '6.5s', color: '#ebecd0' },
  { icon: '♝', top: '48%', left: '4%', size: 38, delay: '1.9s', duration: '5.2s', color: '#dcdad5' },
  { icon: '♙', top: '52%', right: '5%', size: 36, delay: '1.1s', duration: '4.9s', color: '#ebecd0' },
];

export default function AuthModal({ initialTab, onClose }) {
  const [tab, setTab] = useState(initialTab || 'signup');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      if (tab === 'signup') {
        const { error: err } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: username.trim() || email.split('@')[0],
            },
          },
        });
        if (err) throw err;
        setInfo('Account created! Switch to Log In if not signed in automatically.');
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(err.message);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(18, 17, 15, 0.85)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: 16,
        overflow: 'hidden',
      }}
    >
      <style>{`
        @keyframes chessFloat {
          0%, 100% { transform: translateY(0px) rotate(-6deg); }
          50% { transform: translateY(-18px) rotate(6deg); }
        }
        @keyframes badgeBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-4px); }
        }
      `}</style>

      {/* Floating Chess Pieces Around the Screen */}
      {FLOATING_PIECES.map((p, idx) => (
        <span
          key={idx}
          style={{
            position: 'absolute',
            top: p.top,
            bottom: p.bottom,
            left: p.left,
            right: p.right,
            fontSize: p.size,
            color: p.color,
            opacity: 0.22,
            pointerEvents: 'none',
            userSelect: 'none',
            filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.5))',
            animation: `chessFloat ${p.duration} ease-in-out infinite ${p.delay}`,
          }}
        >
          {p.icon}
        </span>
      ))}

      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          background: 'linear-gradient(180deg, #2b2926 0%, #21201d 100%)',
          padding: '28px 26px',
          borderRadius: 16,
          width: '100%',
          maxWidth: 420,
          border: '1px solid #45423d',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.75)',
          overflow: 'hidden',
        }}
      >
        {/* Subtle Corner Pieces Inside Card */}
        <span style={{ position: 'absolute', top: -8, right: 44, fontSize: 54, opacity: 0.06, pointerEvents: 'none', animation: 'chessFloat 5s ease-in-out infinite' }}>♞</span>
        <span style={{ position: 'absolute', bottom: -10, left: 14, fontSize: 58, opacity: 0.06, pointerEvents: 'none', animation: 'chessFloat 6s ease-in-out infinite 1s' }}>♛</span>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 26, color: '#81b64c', display: 'inline-block', animation: 'badgeBob 3s ease-in-out infinite' }}>♞</span>
              <h2 style={{ margin: 0, fontSize: 23, fontWeight: 900, letterSpacing: '-0.4px' }}>
                {tab === 'signup' ? 'Join ChessArena' : 'Welcome Back'}
              </h2>
            </div>
            <p style={{ margin: '5px 0 0', fontSize: 13, color: '#a8a59e', lineHeight: 1.4 }}>
              {tab === 'signup'
                ? 'Create your account to save your name, challenge players live, and review every game.'
                : 'Log in to jump back onto the board.'}
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, width: 32, height: 32, color: '#bab8b2', fontSize: 16, cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        {/* Highlight Strip on Sign Up */}
        {tab === 'signup' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, background: '#1c1b18', padding: '10px 12px', borderRadius: 10, border: '1px solid #383632', marginBottom: 16 }}>
            {[
              { icon: '⚡', label: 'Live Matches' },
              { icon: '🤖', label: '5 Smart Bots' },
              { icon: '🔍', label: 'Game Review' },
            ].map((item) => (
              <div key={item.label} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#dcdad5' }}>
                <div style={{ fontSize: 16, marginBottom: 2 }}>{item.icon}</div>
                <div>{item.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Google Button */}
        <button
          onClick={handleGoogleLogin}
          style={{
            width: '100%',
            padding: '12px 16px',
            background: '#ffffff',
            color: '#1f1e1b',
            border: 'none',
            borderRadius: 8,
            fontWeight: 800,
            fontSize: 15,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
          }}
        >
          <span style={{ fontSize: 18, fontWeight: 900, color: '#4285F4' }}>G</span>
          <span>Continue with Google</span>
        </button>

        <div style={{ textAlign: 'center', color: '#8b8882', fontSize: 11, margin: '13px 0', fontWeight: 800, letterSpacing: '0.8px' }}>
          OR CONTINUE WITH EMAIL
        </div>

        {/* Form */}
        <form onSubmit={handleEmailAuth} style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {tab === 'signup' && (
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Choose a ChessArena username"
              style={{ padding: '11px 12px', borderRadius: 8, background: '#1e1d1a', color: '#fff', border: '1px solid #45423d', fontSize: 14 }}
            />
          )}
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            style={{ padding: '11px 12px', borderRadius: 8, background: '#1e1d1a', color: '#fff', border: '1px solid #45423d', fontSize: 14 }}
          />
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (min 6 characters)"
            style={{ padding: '11px 12px', borderRadius: 8, background: '#1e1d1a', color: '#fff', border: '1px solid #45423d', fontSize: 14 }}
          />

          {error && <div style={{ color: '#ff6b6b', fontSize: 13, fontWeight: 600 }}>{error}</div>}
          {info && <div style={{ color: '#81b64c', fontSize: 13, fontWeight: 600 }}>{info}</div>}

          <button
            type="submit"
            disabled={loading}
            style={{
              marginTop: 4,
              width: '100%',
              padding: '13px 16px',
              background: '#81b64c',
              color: '#fff',
              border: 'none',
              borderRadius: 8,
              boxShadow: '0 4px 0 #5d8c32',
              fontWeight: 800,
              fontSize: 16,
              cursor: 'pointer',
            }}
          >
            {loading ? 'Please wait...' : tab === 'signup' ? 'Create Account' : 'Log In'}
          </button>
        </form>

        {/* Footer Switch */}
        <div style={{ marginTop: 16, textAlign: 'center', fontSize: 13, color: '#9b9892' }}>
          {tab === 'signup' ? (
            <>
              Already have an account?{' '}
              <span onClick={() => { setTab('login'); setError(''); }} style={{ color: '#81b64c', fontWeight: 800, cursor: 'pointer' }}>
                Log In
              </span>
            </>
          ) : (
            <>
              New to ChessArena?{' '}
              <span onClick={() => { setTab('signup'); setError(''); }} style={{ color: '#81b64c', fontWeight: 800, cursor: 'pointer' }}>
                Sign Up Free
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


