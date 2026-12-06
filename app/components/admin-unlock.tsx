'use client';

import { useEffect, useState } from 'react';

/** Hidden main-menu toolbar (tiny dot, top-left). Typing "Basil" (any case) unlocks SIR-ROBOKILLER. */
export default function AdminUnlock({ isVisible, onCode }: { isVisible: () => boolean; onCode: (code: string) => boolean }) {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setShow(!!isVisible()), 400);
    return () => window.clearInterval(id);
  }, [isVisible]);

  if (!show) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const submit = () => {
    if (!code) return;
    const ok = onCode(code);
    setCode('');
    setMsg(ok ? 'ACCEPTED' : '');
    window.setTimeout(() => setOpen(false), ok ? 1000 : 0);
  };

  return (
    <div
      onPointerDown={stop} onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onKeyDown={stop} onKeyUp={stop}
      style={{ position: 'fixed', left: 6, top: 6, zIndex: 45, fontFamily: 'Teko, sans-serif', color: '#F2E9DC' }}
    >
      {!open ? (
        <button
          type="button" aria-label="Hidden toolbar" onClick={() => { setOpen(true); setMsg(''); }}
          style={{ width: 22, height: 22, border: 'none', background: 'transparent', color: 'rgba(242,233,220,0.18)', cursor: 'pointer', fontSize: 14, lineHeight: '22px', padding: 0 }}
        >·</button>
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); submit(); }}
          style={{ display: 'flex', gap: 6, alignItems: 'center', background: 'rgba(5,5,5,0.92)', padding: '4px 8px', border: '1px solid rgba(242,233,220,0.16)', borderRadius: 3 }}
        >
          <input
            type="text" autoComplete="off" autoFocus value={code} maxLength={32} aria-label="Toolbar input"
            onChange={(e) => setCode(e.target.value)}
            style={{ width: 130, background: '#111', color: '#F2E9DC', border: '1px solid #333', fontFamily: 'Teko, sans-serif', fontSize: 16, padding: '0 6px' }}
          />
          <button type="submit" style={{ background: '#E0B12A', color: '#050505', border: 'none', fontFamily: 'Teko, sans-serif', fontSize: 16, padding: '0 8px', cursor: 'pointer' }}>GO</button>
          <button type="button" aria-label="Close" onClick={() => { setOpen(false); setCode(''); }} style={{ background: 'transparent', color: '#F2E9DC', border: 'none', cursor: 'pointer', fontSize: 16 }}>×</button>
          {msg && <span style={{ fontSize: 14, letterSpacing: '0.06em', color: '#E0B12A' }}>{msg}</span>}
        </form>
      )}
    </div>
  );
}
