import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRESET_QUIZZES } from '../../data';
import { useQuizHistoryStore, useUploadedQuizStore, type QuizAttempt } from '../../store';
import { HomePage } from './HomePage';

const attempt: QuizAttempt = {
  quizId: 'name-that-sound',
  quizLabel: 'Name That Sound',
  finishedAt: Date.UTC(2026, 11, 1, 15, 0),
  score: 4,
  total: 6,
  answers: [],
};

describe('HomePage', () => {
  const onNavigate = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    useQuizHistoryStore.setState({ attempts: [] });
    useUploadedQuizStore.setState({ quizzes: [] });
    onNavigate.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('starts listening on the 3D torso', () => {
    render(<HomePage onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('button', { name: /start listening/i }));
    expect(onNavigate).toHaveBeenCalledWith('/3d');
  });

  it('opens the quiz list and counts built-in and uploaded quizzes', () => {
    const [first] = PRESET_QUIZZES;
    if (!first) throw new Error('Expected a preset quiz');
    useUploadedQuizStore.setState({ quizzes: [{ ...first, id: 'uploaded-copy' }] });
    render(<HomePage onNavigate={onNavigate} />);

    expect(
      screen.getByText(`${String(PRESET_QUIZZES.length + 1)} quizzes available.`, { exact: false }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /choose a quiz/i }));
    expect(onNavigate).toHaveBeenCalledWith('/quiz');
  });

  it('hides the recent attempt panel until a quiz has been finished', () => {
    render(<HomePage onNavigate={onNavigate} />);
    expect(screen.queryByText('Pick up where you left off')).toBeNull();
  });

  it('shows the most recent attempt with its score', () => {
    useQuizHistoryStore.setState({ attempts: [attempt] });
    render(<HomePage onNavigate={onNavigate} />);

    expect(screen.getByText('Pick up where you left off')).toBeDefined();
    expect(screen.getByText('Name That Sound')).toBeDefined();
    expect(screen.getByText(/Last attempt: 4 of 6 correct/)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /go to quizzes/i }));
    expect(onNavigate).toHaveBeenCalledWith('/quiz');
  });

  it('points instructors to their tools', () => {
    render(<HomePage onNavigate={onNavigate} />);
    fireEvent.click(screen.getByRole('link', { name: /instructor tools/i }));
    expect(onNavigate).toHaveBeenCalledWith('/builder');
  });
});
