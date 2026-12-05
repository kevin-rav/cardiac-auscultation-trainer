import { ArrowRight, ClipboardCheck, Stethoscope } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PRESET_QUIZZES } from '../../data';
import { useQuizHistoryStore, useUploadedQuizStore } from '../../store';
import { formatAttemptDate } from '../quiz/formatDate';

interface HomePageProps {
  onNavigate: (path: string) => void;
}

/** Start screen for students: one clear place to begin, then practice and progress. */
export function HomePage({ onNavigate }: HomePageProps) {
  const lastAttempt = useQuizHistoryStore((s) => s.attempts[0]);
  const uploadedCount = useUploadedQuizStore((s) => s.quizzes.length);
  const quizCount = PRESET_QUIZZES.length + uploadedCount;

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-8 md:space-y-10 md:px-6 md:py-14">
      <header className="max-w-2xl space-y-3">
        <h1 className="text-3xl leading-tight font-bold tracking-tight md:text-5xl">
          Learn to hear the heart.
        </h1>
        <p className="text-base text-muted-foreground md:text-lg">
          Place the stethoscope at each auscultation site, listen to normal and abnormal heart
          sounds, then test yourself.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="ring-2 ring-primary/30">
          <CardHeader className="gap-3">
            <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Stethoscope className="size-6" aria-hidden />
            </span>
            <CardTitle className="text-xl">Listen on the chest</CardTitle>
            <CardDescription className="text-base">
              Pick a site on the 3D torso and a condition. Hear how S1, S2, gallops and murmurs
              change from site to site.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              size="lg"
              className="h-11 px-5 text-base"
              onClick={() => {
                onNavigate('/3d');
              }}
            >
              Start listening
              <ArrowRight aria-hidden />
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="gap-3">
            <span className="flex size-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <ClipboardCheck className="size-6" aria-hidden />
            </span>
            <CardTitle className="text-xl">Practice with a quiz</CardTitle>
            <CardDescription className="text-base">
              Listen to a sound and answer. You see the explanation right away, then can review your
              attempts. {quizCount} {quizCount === 1 ? 'quiz' : 'quizzes'} available.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              size="lg"
              variant="outline"
              className="h-11 px-5 text-base"
              onClick={() => {
                onNavigate('/quiz');
              }}
            >
              Choose a quiz
            </Button>
          </CardContent>
        </Card>
      </div>

      {lastAttempt !== undefined && (
        <section
          aria-labelledby="recent-attempt"
          className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <h2 id="recent-attempt" className="text-sm font-medium text-muted-foreground">
              Pick up where you left off
            </h2>
            <p className="text-lg font-semibold">{lastAttempt.quizLabel}</p>
            <p className="text-sm text-muted-foreground">
              Last attempt: {lastAttempt.score} of {lastAttempt.total} correct ·{' '}
              {formatAttemptDate(lastAttempt.finishedAt)}
            </p>
          </div>
          <Button
            variant="outline"
            className="h-11 px-4"
            onClick={() => {
              onNavigate('/quiz');
            }}
          >
            Go to quizzes
          </Button>
        </section>
      )}

      <p className="text-sm text-muted-foreground">
        Teaching this course?{' '}
        <a
          href={`${import.meta.env.BASE_URL}builder`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/builder');
          }}
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Build or upload quizzes in Instructor tools
        </a>
        .
      </p>
    </main>
  );
}
