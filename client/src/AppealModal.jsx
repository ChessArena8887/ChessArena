import { useState, useEffect } from 'react';
import { supabase } from './supabase';

export default function AppealModal({ user, profile, onClose }) {
  const [message, setMessage] = useState('');
  const [existingAppeal, setExistingAppeal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const displayName = profile?.username || user?.email?.split('@')[0] || 'Player';
  const isUnappealable = Boolean(profile?.unappealable_ban);

  const loadMyAppeal = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('ban_appeals')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setExistingAppeal(data || null);
    setLoading(false);
  };

  useEffect(() => {
    loadMyAppeal();
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = message.trim();
    if (!clean || !user || isUnappealable || existingAppeal) return;
    setSubmitting(true);

    await supabase.from('ban_appeals').insert({
      user_id: user.id,
      username: displayName,
      ban_reason: profile?.ban_reason || 'Rule violation',
      appeal_message: clean,
      status: 'pending',
    });

    setMessage('');
    setSubmitting(false);
    loadMyAppeal();
  };

  // Strict 1-time appeal rule: only allowed if not unappealable AND no appeal has ever been submitted
  const canSubmitAppeal = !isUnappealable && !existingAppeal;

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.78)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 65, padding: 16 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ background: '#262522', border: '1px solid #45423d', borderRadius: 12, width: '100%', maxWidth: 460, padding: 24, color: '#fff', boxShadow: '0 20px 50px rgba(0,0,0,0.65)' }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>
            {isUnappealable ? '⛔ Permanent Suspension' : '📝 Ban Appeal (1 Attempt)'}
          </h2>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', color: '#9b9892', fontSize: 20, cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ background: 'rgba(202, 52, 49, 0.2)', border: '1px solid #ca3431', borderRadius: 8, padding: '10px 12px', marginBottom: 16, fontSize: 13 }}>
          <div style={{ fontWeight: 800, color: '#ff6b6b' }}>
            {isUnappealable ? '⛔ Unappealable Permanent Ban' : '🔨 Account Suspended'}
          </div>
          <div style={{ color: '#dcdad5', marginTop: 4 }}>
            Reason: <strong>{profile?.ban_reason || 'Rule violation'}</strong>
          </div>
        </div>

        {isUnappealable ? (
          <div style={{ background: '#302e2b', border: '1px solid #ca3431', borderRadius: 8, padding: 14, textAlign: 'center', fontSize: 13, color: '#ff6b6b', fontWeight: 700 }}>
            The Site Owner has marked this suspension as permanent and unappealable. You cannot submit an appeal.
          </div>
        ) : loading ? (
          <div style={{ textAlign: 'center', color: '#9b9892', padding: 16, fontSize: 13 }}>Checking appeal status...</div>
        ) : existingAppeal ? (
          <div style={{ background: '#302e2b', border: '1px solid #45423d', borderRadius: 8, padding: 14, fontSize: 13 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontWeight: 800, color: '#bab8b2' }}>Your One-Time Appeal</span>
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontSize: 11,
                  fontWeight: 900,
                  background: existingAppeal.status === 'approved' ? '#81b64c' : existingAppeal.status === 'denied' ? '#ca3431' : '#f7c631',
                  color: existingAppeal.status === 'pending' ? '#1f1e1b' : '#fff',
                }}
              >
                {existingAppeal.status.toUpperCase()}
              </span>
            </div>
            <div style={{ color: '#dcdad5', fontSize: 12, fontStyle: 'italic' }}>"{existingAppeal.appeal_message}"</div>
            {existingAppeal.staff_note && (
              <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #45423d', fontSize: 12, color: '#f7c631' }}>
                Staff Response ({existingAppeal.reviewed_by || 'Staff'}): {existingAppeal.staff_note}
              </div>
            )}
            <div style={{ marginTop: 10, fontSize: 11, color: '#9b9892', textAlign: 'center' }}>
              {existingAppeal.status === 'denied'
                ? 'Your single appeal was denied. No further appeals can be submitted.'
                : 'You have used your 1 appeal attempt. Please wait for Staff review.'}
            </div>
          </div>
        ) : canSubmitAppeal ? (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 12, color: '#f7c631', fontWeight: 700 }}>
              ⚠️ You only get ONE appeal. Make sure your explanation is clear and respectful.
            </div>
            <textarea
              rows={4}
              required
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your one-time appeal to the Owner & Moderators..."
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 8, background: '#302e2b', border: '1px solid #45423d', color: '#fff', fontSize: 13, resize: 'vertical', fontFamily: 'inherit' }}
            />
            <button
              type="submit"
              disabled={submitting}
              style={{ width: '100%', padding: '12px 16px', background: '#81b64c', color: '#fff', border: 'none', borderRadius: 8, fontSize: 15, fontWeight: 800, cursor: 'pointer' }}
            >
              {submitting ? 'Sending Appeal...' : '📨 Submit One-Time Appeal'}
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
