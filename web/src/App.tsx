import { useEffect, useState } from 'react';
import { getLocationSnapshot } from './lib/navigate';
import { DemoBanner } from './components/DemoBanner';
import { ExplorerPage } from './pages/ExplorerPage';
import { LandingPage } from './pages/LandingPage';

export function App() {
  const [{ path, search }, setLocation] = useState(getLocationSnapshot);

  useEffect(() => {
    const sync = () => setLocation(getLocationSnapshot());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  const page =
    path === '/explorer' ? (
      <ExplorerPage
        focusAssistant={new URLSearchParams(search).get('assistant') === '1'}
      />
    ) : (
      <LandingPage />
    );

  return (
    <>
      <DemoBanner />
      {page}
    </>
  );
}
