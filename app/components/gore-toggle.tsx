'use client';

import { useEffect, useState } from 'react';

/** Main-menu GORE ON/OFF switch (top-right). Off strips blood/flesh FX; tank parts stay. Persists via the engine (tet_gore_v1). */
export default function GoreToggle({ isVisible, getGore, setGore }: { isVisible: () => boolean; getGore: () => boolean; setGore: (on: boolean) => void }) {
  const [show, setShow] = useState(false);
  const [on, setOn] = useState(true);

  useEffect(() => {
    const tick = () => { setShow(!!isVisible()); setOn(getGore()); };
    tick();
    const id = window.setInterval(tick, 400);
    return () => window.clearInterval(id);
  }, [isVisible, getGore]);

  if (!show) return null;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const flip = () => { const next = !on; setGore(next); setOn(next); };

  return (
    <button
      type="button" aria-pressed={on} aria-label={`Gore effects ${on ? 'on' : 'off'}`}
      onPointerDown={stop} onMouseDown={stop} onMouseUp={stop} onTouchStart={stop} onKeyDown={stop} onKeyUp={stop}
      onClick={flip}
      style={{
        position: 'fixed', right: 10, top: 10, zIndex: 45, minWidth: 92, minHeight: 32, padding: '2px 12px',
        fontFamily: 'Teko, sans-serif', fontSize: 20, letterSpacing: '0.08em', lineHeight: '28px', cursor: 'pointer',
        background: 'rgba(5,5,5,0.85)', color: on ? '#FF3B3B' : '#8A8580',
        border: `1px solid ${on ? 'rgba(255,59,59,0.55)' : 'rgba(242,233,220,0.2)'}`, borderRadius: 3,
      }}
    >GORE: {on ? 'ON' : 'OFF'}</button>
  );
}
