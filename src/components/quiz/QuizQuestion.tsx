import { Check, Play, Square, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { BeatDiagram } from './BeatDiagram';
import {
  formatAnswer,
  getCurrentQuestion,
  isAnswerCorrect,
  useQuizStore,
  type QuizAnswer,
} from '../../store';

interface QuizQuestionProps {
  /** Called once per question with the learner's selected answer. */
  onRecord: (questionId: string, selected: QuizAnswer) => void;
  /** Called when the learner finishes the last question, before the results show. */
  onFinish: () => void;
}

const CORRECT_STYLE =
  'border-2 border-success bg-success/10 text-success hover:bg-success/10 hover:text-success';
const WRONG_STYLE =
  'border-2 border-destructive bg-destructive/10 text-destructive hover:bg-destructive/10 hover:text-destructive';

export function QuizQuestion({ onRecord, onFinish }: QuizQuestionProps) {
  const quiz = useQuizStore((s) => s.quiz);
  const question = useQuizStore(getCurrentQuestion);
  const questionIndex = useQuizStore((s) => s.questionIndex);
  const selectedAnswer = useQuizStore((s) => s.selectedAnswer);
  const correct = useQuizStore(isAnswerCorrect);
  const isPlaying = useQuizStore((s) => s.isPlaying);
  const audioError = useQuizStore((s) => s.audioError);

  const answer = useQuizStore((s) => s.answer);
  const nextQuestion = useQuizStore((s) => s.nextQuestion);
  const playSound = useQuizStore((s) => s.playSound);
  const stopSound = useQuizStore((s) => s.stopSound);
  const exitQuiz = useQuizStore((s) => s.exitQuiz);

  if (quiz === null || question === null) return null;

  const total = quiz.questions.length;
  const answered = selectedAnswer !== null;
  const isLast = questionIndex === total - 1;

  const handleNext = () => {
    if (isLast) onFinish();
    nextQuestion();
  };

  const handleAnswer = (choice: QuizAnswer) => {
    if (answered) return;
    answer(choice);
    onRecord(question.id, choice);
  };

  const optionStyle = (choice: QuizAnswer): string => {
    if (!answered) return '';
    if (choice === question.answer) return CORRECT_STYLE;
    if (choice === selectedAnswer) return WRONG_STYLE;
    return 'opacity-60';
  };

  const answeredCount = questionIndex + (answered ? 1 : 0);
  const choices = question.type === 'multiple-choice' ? question.choices : undefined;
  const options: { value: QuizAnswer; label: string }[] = choices
    ? choices.map((c) => ({ value: c.id, label: c.label }))
    : [
        { value: true, label: 'Yes' },
        { value: false, label: 'No' },
      ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{quiz.label}</span>
          <span>
            Question {questionIndex + 1} of {total}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={answeredCount}
          className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${String((answeredCount / total) * 100)}%` }}
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl leading-tight font-bold">{question.prompt}</h1>
          </CardTitle>
          <CardDescription>Listen, then answer. The sound loops until you stop it.</CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2 py-2">
            <Button
              type="button"
              size="lg"
              variant={isPlaying ? 'secondary' : 'default'}
              className="h-16 w-full max-w-xs gap-3 rounded-full text-lg [&_svg:not([class*='size-'])]:size-5"
              onClick={() => {
                if (isPlaying) stopSound();
                else playSound();
              }}
            >
              {isPlaying ? <Square aria-hidden /> : <Play aria-hidden />}
              {isPlaying ? 'Stop sound' : 'Play sound'}
            </Button>
            {isPlaying && <Badge variant="secondary">Playing on a loop</Badge>}
          </div>

          {audioError !== null && (
            <p role="alert" className="text-sm text-destructive">
              Could not play the sound: {audioError}
            </p>
          )}

          <div className={choices ? 'grid gap-2 sm:grid-cols-2' : 'grid grid-cols-2 gap-3'}>
            {options.map((option) => (
              <Button
                key={String(option.value)}
                type="button"
                variant="outline"
                className={`${choices ? 'h-12 text-base' : 'h-14 text-lg'} ${optionStyle(option.value)}`}
                aria-pressed={selectedAnswer === option.value}
                onClick={() => {
                  handleAnswer(option.value);
                }}
              >
                {option.label}
              </Button>
            ))}
          </div>

          <div role="status" aria-live="polite">
            {answered && (
              <div
                className={`space-y-1.5 rounded-lg border p-4 ${
                  correct === true
                    ? 'border-success/40 bg-success/10'
                    : 'border-destructive/30 bg-destructive/10'
                }`}
              >
                <p
                  className={`flex items-center gap-1.5 text-base font-semibold ${
                    correct === true ? 'text-success' : 'text-destructive'
                  }`}
                >
                  {correct === true ? (
                    <Check className="size-4" aria-hidden />
                  ) : (
                    <X className="size-4" aria-hidden />
                  )}
                  {correct === true ? 'Correct' : 'Not quite'}
                </p>
                <p className="text-sm font-medium">
                  The answer is {formatAnswer(question.answer, choices)}.
                </p>
                {question.explanation !== undefined && (
                  <p className="text-sm leading-relaxed">{question.explanation}</p>
                )}
                <BeatDiagram question={question} />
              </div>
            )}
          </div>
        </CardContent>

        <CardFooter className="justify-between">
          <Button type="button" variant="ghost" onClick={exitQuiz}>
            Exit quiz
          </Button>
          <Button
            type="button"
            size="lg"
            className="h-11 px-5"
            onClick={handleNext}
            disabled={!answered}
          >
            {isLast ? 'See results' : 'Next question'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
