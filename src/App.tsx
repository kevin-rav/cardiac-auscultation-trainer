import { useEffect, useState } from 'react';
import {
  HomePage,
  MobileTabBar,
  Navigation,
  AudioTuner,
  QuizBuilderPage,
  QuizPage,
  Torso3DPage,
  useApplyTheme,
} from './components';

// The app is served under a subpath on GitHub Pages, so routes are kept
// relative to Vite's base URL.
const BASE_PATH = import.meta.env.BASE_URL.replace(/\/$/, '');

function getAppPath(): string {
  const { pathname } = window.location;
  const path = pathname.startsWith(BASE_PATH) ? pathname.slice(BASE_PATH.length) : pathname;
  return path || '/';
}

export function App() {
  useApplyTheme();

  const [currentPath, setCurrentPath] = useState(() => {
    if (typeof window !== 'undefined') {
      return getAppPath();
    }
    return '/';
  });

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(getAppPath());
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const handleNavigate = (path: string) => {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', BASE_PATH + path);
      setCurrentPath(path);
    }
  };

  const isTunerRoute =
    currentPath.startsWith('/audio-tuner') ||
    (typeof window !== 'undefined' &&
      (window.location.hash === '#/audio-tuner' ||
        window.location.search.includes('tool=audio-tuner')));

  const isQuizRoute = currentPath.startsWith('/quiz');
  const isBuilderRoute = currentPath.startsWith('/builder');
  const isTorsoRoute = currentPath.startsWith('/3d') || currentPath.startsWith('/torso');

  return (
    <div
      className={`flex flex-col bg-background text-foreground ${
        isTorsoRoute
          ? 'h-screen overflow-hidden supports-[height:100dvh]:h-dvh'
          : 'min-h-screen supports-[height:100dvh]:min-h-dvh'
      }`}
    >
      <Navigation currentPath={currentPath} onNavigate={handleNavigate} />

      {isTunerRoute ? (
        <AudioTuner />
      ) : isQuizRoute ? (
        <QuizPage onNavigate={handleNavigate} />
      ) : isBuilderRoute ? (
        <QuizBuilderPage />
      ) : isTorsoRoute ? (
        <Torso3DPage />
      ) : (
        <HomePage onNavigate={handleNavigate} />
      )}
      <MobileTabBar currentPath={currentPath} onNavigate={handleNavigate} />
    </div>
  );
}
