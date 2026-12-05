import { Button } from '@/components/ui/button';
import { ThemeToggle } from './theme';

interface NavigationProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navigation({ currentPath, onNavigate }: NavigationProps) {
  const isTuner = currentPath.startsWith('/audio-tuner');
  const isQuiz = currentPath.startsWith('/quiz');
  const isBuilder = currentPath.startsWith('/builder');
  const isTorso = currentPath.startsWith('/3d') || currentPath.startsWith('/torso');

  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-3 sm:px-6">
      <button
        type="button"
        onClick={() => {
          onNavigate('/');
        }}
        className="cursor-pointer rounded-md bg-primary px-3 py-1.5 text-base font-semibold tracking-tight text-primary-foreground transition-colors hover:bg-primary/90"
      >
        Cardiac Auscultation Trainer
      </button>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <Button
          type="button"
          variant={!isTuner && !isQuiz && !isBuilder && !isTorso ? 'default' : 'ghost'}
          size="sm"
          onClick={() => {
            onNavigate('/');
          }}
          data-testid="nav-main"
        >
          Trainer
        </Button>
        <Button
          type="button"
          variant={isTuner ? 'default' : 'ghost'}
          size="sm"
          onClick={() => {
            onNavigate('/audio-tuner');
          }}
          data-testid="nav-tuner"
        >
          Audio Tuner
        </Button>
        <Button
          type="button"
          variant={isQuiz ? 'default' : 'ghost'}
          size="sm"
          onClick={() => {
            onNavigate('/quiz');
          }}
          data-testid="nav-quiz"
        >
          Quiz
        </Button>
        <Button
          type="button"
          variant={isBuilder ? 'default' : 'ghost'}
          size="sm"
          onClick={() => {
            onNavigate('/builder');
          }}
          data-testid="nav-builder"
        >
          Quiz Builder
        </Button>
        <Button
          type="button"
          variant={isTorso ? 'default' : 'ghost'}
          size="sm"
          onClick={() => {
            onNavigate('/3d');
          }}
          data-testid="nav-3d"
        >
          3D Model
        </Button>
        <ThemeToggle />
      </div>
    </nav>
  );
}
