import { create } from 'zustand';
import { CardiacAudioPlayer } from '../audio';
import { getBeatTimeline, type BeatTimeline } from '../engine';
import type { Quiz, QuizAnswer, QuizChoice, QuizQuestion, SoundSet } from '../engine/schema';
import { manifest, quizzesRecord, soundSetsRecord } from '../data';
import { useUploadedQuizStore } from './uploadedQuizStore';

export type { Quiz, QuizAnswer, QuizChoice, QuizQuestion } from '../engine/schema';
export type { BeatMark, BeatTimeline } from '../engine';

export interface QuizState {
  quiz: Quiz | null;
  questionIndex: number;
  /** The learner's answer to the current question, or null before they answer. */
  selectedAnswer: QuizAnswer | null;
  isFinished: boolean;
  isPlaying: boolean;
  audioError: string | null;

  startQuiz: (id: string) => boolean;
  answer: (choice: QuizAnswer) => void;
  nextQuestion: () => void;
  restart: () => void;
  exitQuiz: () => void;
  /** Play the current question's sound set on a loop until stopped. */
  playSound: () => void;
  stopSound: () => void;
}

export function getCurrentQuestion(state: QuizState): QuizQuestion | null {
  return state.quiz?.questions[state.questionIndex] ?? null;
}

/** Null until the current question is answered. */
export function isAnswerCorrect(state: QuizState): boolean | null {
  const question = getCurrentQuestion(state);
  if (!question || state.selectedAnswer === null) return null;
  return state.selectedAnswer === question.answer;
}

/** One beat of a question's sound, for the feedback diagram; null if the sound set is unknown. */
export function getQuestionBeat(question: QuizQuestion): BeatTimeline | null {
  const soundSet = soundSetsRecord[question.sound.soundSet];
  return soundSet ? getBeatTimeline(soundSet, question.sound.bpm) : null;
}

/** Display text for an answer: Yes or No, or the matching choice's label. */
export function formatAnswer(value: QuizAnswer, choices?: readonly QuizChoice[]): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return choices?.find((c) => c.id === value)?.label ?? value;
}

/** A yes-no question takes true or false; a multiple-choice question takes one of its choice ids. */
function isValidAnswer(question: QuizQuestion, choice: QuizAnswer): boolean {
  if (question.type === 'yes-no') return typeof choice === 'boolean';
  return question.choices.some((c) => c.id === choice);
}

let quizPlayer: CardiacAudioPlayer | null = null;

function getPlayer(soundSet: SoundSet): CardiacAudioPlayer {
  if (!quizPlayer) {
    quizPlayer = new CardiacAudioPlayer(soundSet, undefined, manifest);
    void quizPlayer.getSampleLoader().preloadManifest(manifest);
  }
  return quizPlayer;
}

export function setQuizPlayerInstance(player: CardiacAudioPlayer | null): void {
  quizPlayer = player;
}

const initialProgress = {
  questionIndex: 0,
  selectedAnswer: null,
  isFinished: false,
};

export const useQuizStore = create<QuizState>((set, get) => ({
  quiz: null,
  ...initialProgress,
  isPlaying: false,
  audioError: null,

  startQuiz: (id) => {
    const quiz =
      quizzesRecord[id] ?? useUploadedQuizStore.getState().quizzes.find((q) => q.id === id);
    if (!quiz) return false;
    get().stopSound();
    set({ quiz, ...initialProgress });
    return true;
  },

  answer: (choice) => {
    const state = get();
    const question = getCurrentQuestion(state);
    // Lock in the first answer so feedback cannot be changed by clicking again.
    if (!question || state.selectedAnswer !== null || !isValidAnswer(question, choice)) return;
    set({ selectedAnswer: choice });
  },

  nextQuestion: () => {
    const { quiz, questionIndex, selectedAnswer } = get();
    if (!quiz || selectedAnswer === null) return;

    get().stopSound();
    const next = questionIndex + 1;
    if (next >= quiz.questions.length) {
      set({ isFinished: true });
      return;
    }
    set({ questionIndex: next, selectedAnswer: null });
  },

  restart: () => {
    if (!get().quiz) return;
    get().stopSound();
    set(initialProgress);
  },

  exitQuiz: () => {
    get().stopSound();
    set({ quiz: null, ...initialProgress });
  },

  playSound: () => {
    const question = getCurrentQuestion(get());
    if (!question) return;

    const soundSet = soundSetsRecord[question.sound.soundSet];
    if (!soundSet) {
      set({ audioError: `Unknown sound set "${question.sound.soundSet}"` });
      return;
    }

    const player = getPlayer(soundSet);
    player.stop();
    player.setSoundSet(soundSet);
    player.setBpm(question.sound.bpm);
    player.setLoop(true);
    set({ isPlaying: true, audioError: null });
    player.play().catch((err: unknown) => {
      set({ isPlaying: false, audioError: err instanceof Error ? err.message : String(err) });
    });
  },

  stopSound: () => {
    quizPlayer?.stop();
    set({ isPlaying: false });
  },
}));
