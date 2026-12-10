'use client';

import { useEffect, useRef, useCallback } from 'react';
import { GameEngine } from '../game/game-engine';
import type { GameStats } from '../game/types';
import AdminUnlock from './admin-unlock';
import MenuExit from './menu-exit';
import StartGate from './start-gate';

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const submitScore = useCallback(async (stats: GameStats) => {
    // Static export (Operation Clean Room) has no server — skip the online board.
    if (process.env.NEXT_PUBLIC_STATIC_EXPORT === '1') return;
    try {
      await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Player's chosen callsign from the PROFILE screen; falls back to
          // KING only if they never picked one.
          playerName: (stats?.commanderName && stats.commanderName.trim()) || 'KING',
          score: stats?.score ?? 0,
          maxChain: stats?.maxChain ?? 0,
          devours: stats?.totalDevours ?? 0,
          timeSurvived: stats?.timeSurvived ?? 0,
          wavesCleared: stats?.wavesCleared ?? 0,
        }),
      });
    } catch (err: any) {
      console.error('Score submission failed:', err);
    }
  }, []);

  const bannerVisible = useCallback(() => !!engineRef.current?.isMainMenu, []);
  const toolbarCode = useCallback((code: string) => !!engineRef.current?.submitHiddenCode(code), []);
  const menuExit = useCallback(() => engineRef.current?.exitToTitle(), []);
  const startGate = useCallback(() => engineRef.current?.requestStartFullscreen(), []);

  useEffect(() => {
    const canvas = canvasRef?.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas);
    engineRef.current = engine;
    engine.onGameOver = submitScore;
    let disposed = false;
    let billingTimeout: number | undefined;
    const billingReady = engine.initializeGooglePlayPurchases();
    const billingStartupDeadline = new Promise<void>((resolve) => {
      billingTimeout = window.setTimeout(resolve, 5000);
    });
    void Promise.race([billingReady, billingStartupDeadline]).finally(() => {
      if (billingTimeout !== undefined) window.clearTimeout(billingTimeout);
      if (!disposed) engine.start();
    });

    const handleResize = () => engine?.resize?.();
    window.addEventListener('resize', handleResize);

    // No beforeunload prompt: graceful exit is the in-game EXIT (pause + main
    // menu), and the engine autosaves + auto-pauses when the tab is hidden.
    // Fullscreen is requested from the StartGate's first gesture.
    // Some mobile browsers fire orientationchange BEFORE the viewport metrics
    // settle, so re-back the canvas on the event and again a beat later.
    const handleOrientation = () => {
      engine?.resize?.();
      window.setTimeout(() => engine?.resize?.(), 250);
    };
    window.addEventListener('orientationchange', handleOrientation);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleOrientation);
      engine?.destroy?.();
    };
  }, [submitScore]);

  return (
    <>
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        cursor: 'default',
        display: 'block',
        background: '#0A0A0A',
        // Stop the browser hijacking touches for scroll/zoom so taps and drags
        // reach the game's touch handlers cleanly on mobile.
        touchAction: 'none',
      }}
    />
    <AdminUnlock isVisible={bannerVisible} onCode={toolbarCode} />
    <MenuExit isVisible={bannerVisible} onExit={menuExit} />
    <StartGate onStart={startGate} />
    </>
  );
}
