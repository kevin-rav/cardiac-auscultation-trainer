import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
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
        isTorsoRoute ? 'h-dvh overflow-hidden' : 'min-h-dvh'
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
        <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-6 p-4 sm:p-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight">Cardiac Auscultation Trainer</h1>
            <p className="text-sm text-muted-foreground">
              Interactive clinical simulation for foundational cardiac assessment. Choose a module
              below to begin.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>3D Torso Explorer</CardTitle>
                <CardDescription>
                  Practice stethoscope placement and listen to heart sounds across anatomical
                  landmarks.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="default"
                  onClick={() => {
                    handleNavigate('/3d');
                  }}
                >
                  Open 3D Model
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quiz</CardTitle>
                <CardDescription>
                  Test your auscultation skills with interactive listening questions and review past
                  attempts.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleNavigate('/quiz');
                  }}
                >
                  Start Quiz
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Quiz Builder</CardTitle>
                <CardDescription>
                  Create, edit, and export custom yes/no or multiple-choice auscultation quizzes.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleNavigate('/builder');
                  }}
                >
                  Open Quiz Builder
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Audio Tuner</CardTitle>
                <CardDescription>
                  Adjust heart sound frequencies, murmur envelopes, and 3D spatial acoustics.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  onClick={() => {
                    handleNavigate('/audio-tuner');
                  }}
                >
                  Open Audio Tuner
                </Button>
              </CardContent>
            </Card>
          </div>
        </main>
      )}
      <MobileTabBar currentPath={currentPath} onNavigate={handleNavigate} />
    </div>
  );
}
