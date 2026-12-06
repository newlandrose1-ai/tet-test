'use client';

import { useEffect, useState } from 'react';

/** PLAY / TAP TO START gate. Its first gesture is what lets the browser grant fullscreen (it may still decline). */
export default function StartGate({ onStart }: { onStart: () => void }) {
  const [open, setOpen] = useState(true);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    setTouch(window.matchMedia?.('(pointer: coarse)').matches ?? false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      onStart();
      setOpen(false);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    return () => window.removeEventListener('keydown', onKey, { capture: true });
  }, [open, onStart]);

  if (!open) return null;
  const go = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onStart();
    setOpen(false);
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={touch ? 'Tap to start' : 'Click to play'}
      // Touch only grants the browser's user activation on release, so start on pointer-up.
      onPointerDown={stop}
      onPointerUp={go}
      onMouseDown={stop}
      onMouseUp={stop}
      onTouchStart={stop}
      style={{
        position: 'fixed', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 10, cursor: 'pointer',
        background: 'rgba(5,5,5,0.92)', fontFamily: 'Teko, sans-serif', color: '#F2E9DC',
        touchAction: 'none', userSelect: 'none',
      }}
    >
      <span style={{ fontSize: 'clamp(16px, 2.4vw, 22px)', letterSpacing: '0.3em', color: '#8A8580' }}>T/E/T · LAST BITE</span>
      <span
        style={{
          fontSize: 'clamp(40px, 7vw, 72px)', letterSpacing: '0.12em', lineHeight: 1,
          padding: '8px 28px 2px', border: '2px solid #FF3B3B', color: '#FF3B3B', borderRadius: 3,
          boxShadow: '0 0 24px rgba(255,59,59,0.25)',
        }}
      >
        {touch ? 'TAP TO START' : 'CLICK TO PLAY'}
      </span>
      <span style={{ fontSize: 'clamp(14px, 1.8vw, 18px)', letterSpacing: '0.08em', color: '#8A8580' }}>
        Fullscreen is requested on tap. Your browser may decline.
      </span>
    </div>
  );
}
