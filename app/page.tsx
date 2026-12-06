import dynamic from 'next/dynamic';

const GameCanvas = dynamic(() => import('./components/game-canvas'), {
  ssr: false,
  loading: () => (
    <div style={{
      position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
      background: '#0A0A0A', display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: '#DC2626', fontFamily: '"Teko", "Impact", sans-serif', fontWeight: 700, fontSize: '34px', letterSpacing: '0.12em'
    }}>
      LOADING HELLSHOCK...
    </div>
  ),
});

export default function Home() {
  return <GameCanvas />;
}
