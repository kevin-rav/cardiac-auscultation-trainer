import { describe, expect, it } from 'vitest';
import type { SoundSet } from './schema';
import { getBeatTimeline } from './timeline';

const gallopWithMurmur: SoundSet = {
  id: 'fixture',
  label: 'Fixture',
  events: [
    {
      kind: 'transient',
      component: 'S3',
      sample: 's3',
      at: { anchor: 'S2', ms: 140 },
      gain: 1,
      playbackRate: 1,
    },
    {
      kind: 'murmur',
      component: 'systolicMurmur',
      sample: 'murmur-noise',
      from: { anchor: 'S1', fraction: 0.1 },
      to: { anchor: 'S2' },
      shape: 'diamond',
      gain: 1,
      edgeMs: 15,
    },
    {
      kind: 'transient',
      component: 'S2',
      sample: 's2-base',
      at: { anchor: 'S2' },
      gain: 1,
      playbackRate: 1,
    },
    {
      kind: 'transient',
      component: 'S1',
      sample: 's1-apex',
      at: { anchor: 'S1' },
      gain: 1,
      playbackRate: 1,
    },
  ],
};

describe('getBeatTimeline', () => {
  it('places every sound using the cycle model at the given heart rate', () => {
    const beat = getBeatTimeline(gallopWithMurmur, 72);

    // Weissler: 546 - 2.1 * 72 = 394.8, rounded to 395 ms of systole.
    expect(beat.cycleMs).toBeCloseTo(833.33, 1);
    expect(beat.s2Ms).toBe(395);
    expect(beat.marks).toEqual([
      { kind: 'transient', component: 'S1', atMs: 0 },
      { kind: 'murmur', component: 'systolicMurmur', startMs: 40, endMs: 395, shape: 'diamond' },
      { kind: 'transient', component: 'S2', atMs: 395 },
      { kind: 'transient', component: 'S3', atMs: 535 },
    ]);
  });

  it('shortens the cycle and systole at a faster heart rate', () => {
    const slow = getBeatTimeline(gallopWithMurmur, 60);
    const fast = getBeatTimeline(gallopWithMurmur, 120);

    expect(fast.cycleMs).toBe(500);
    expect(fast.s2Ms).toBeLessThan(slow.s2Ms);
    // Diastole shrinks faster than systole, so S2 sits later in the beat.
    expect(fast.s2Ms / fast.cycleMs).toBeGreaterThan(slow.s2Ms / slow.cycleMs);
  });
});
