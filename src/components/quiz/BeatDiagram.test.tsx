import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { QuizQuestion } from '../../store';
import { BeatDiagram } from './BeatDiagram';

function question(soundSet: string, bpm = 72): QuizQuestion {
  return {
    id: 'q',
    type: 'yes-no',
    prompt: 'Is this an S3 gallop?',
    sound: { soundSet, bpm },
    answer: true,
  };
}

describe('BeatDiagram', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws the question sound set and describes it for screen readers', () => {
    render(<BeatDiagram question={question('s3-gallop')} />);

    const diagram = screen.getByRole('img');
    expect(diagram.getAttribute('aria-label')).toMatch(/^One heartbeat at 72 BPM: S1 at 0 ms/);
    expect(diagram.getAttribute('aria-label')).toMatch(/S3 at \d+ ms/);
    expect(screen.getByText('S3')).toBeDefined();
    expect(screen.getByText(/One heartbeat of this sound at 72 BPM/)).toBeDefined();
  });

  it('draws a murmur as its own labelled shape', () => {
    render(<BeatDiagram question={question('aortic-stenosis')} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/Murmur from \d+ to \d+ ms/);
    expect(screen.getByText('Murmur')).toBeDefined();
  });

  it('draws nothing for a sound set it does not know', () => {
    const { container } = render(<BeatDiagram question={question('no-such-set')} />);
    expect(container.innerHTML).toBe('');
  });
});
