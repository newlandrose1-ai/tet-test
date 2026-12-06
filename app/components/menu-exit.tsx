'use client';

import { useEffect, useState } from 'react';

/** Main-menu EXIT with inline confirm. In a browser this returns to the title screen; it cannot close the tab. */
export default function MenuExit({ isVisible, onExit }: { isVisible: () => boolean; onExit: () => void }) {
  const [show, setShow] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    const tick = () => {
      const v = !!isVisible();
      setShow(v);
      if (!v) setConfirm(false);
    };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [isVisible]);

  if (!show) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const guard = { onPointerDown: stop, onMouseDown: stop, onMouseUp: stop, onTouchStart: stop, onKeyDown: stop, onKeyUp: stop };
  const btn = (color: string, border: string): React.CSSProperties => ({
    minWidth: 52, height: 32, padding: '2px 10px', cursor: 'pointer',
    fontFamily: 'Teko, sans-serif', fontSize: 20, letterSpacing: '0.08em', lineHeight: '28px',
    background: 'rgba(5,5,5,0.85)', color, border: `1px solid ${border}`, borderRadius: 3,
  });

  if (!confirm) {
    return (
      <button
        type="button" aria-label="Exit to title" {...guard}
        onClick={() => setConfirm(true)}
        style={{ ...btn('#F2E9DC', 'rgba(242,233,220,0.2)'), position: 'fixed', right: 10, top: 48, zIndex: 45, minWidth: 92 }}
      >EXIT</button>
    );
  }

  return (
    <div
      {...guard}
      role="dialog" aria-label="Exit to title?"
      style={{
        position: 'fixed', right: 10, top: 48, zIndex: 45, display: 'flex', alignItems: 'center', gap: 6,
        padding: '4px 6px 4px 10px', background: 'rgba(5,5,5,0.92)', border: '1px solid rgba(255,59,59,0.55)', borderRadius: 3,
        fontFamily: 'Teko, sans-serif', fontSize: 20, letterSpacing: '0.08em', color: '#F2E9DC',
      }}
    >
      <span>EXIT TO TITLE?</span>
      <button type="button" {...guard} onClick={() => { setConfirm(false); onExit(); }} style={btn('#FF3B3B', 'rgba(255,59,59,0.55)')}>YES</button>
      <button type="button" {...guard} onClick={() => setConfirm(false)} style={btn('#8A8580', 'rgba(242,233,220,0.2)')}>NO</button>
    </div>
  );
}
