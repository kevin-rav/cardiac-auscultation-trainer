import { calculateLandmarks, resolvePositionMs } from './cycle';
import type { Component, MurmurShape, SoundSet } from './schema';

export type BeatMark =
  | { kind: 'transient'; component: Component; atMs: number }
  | { kind: 'murmur'; component: Component; startMs: number; endMs: number; shape: MurmurShape };

/** One heartbeat of a sound set laid out in time, for drawing it. */
export interface BeatTimeline {
  bpm: number;
  /** S1 to the next S1. */
  cycleMs: number;
  /** When S2 starts; systole runs from 0 to here. */
  s2Ms: number;
  /** Every sound in the set, earliest first. */
  marks: BeatMark[];
}

/** Where each sound in a sound set falls within one beat at a heart rate. */
export function getBeatTimeline(soundSet: SoundSet, bpm: number): BeatTimeline {
  const cycleMs = 60000 / bpm;
  const landmarks = calculateLandmarks(cycleMs, bpm);

  const marks: BeatMark[] = soundSet.events.map((event) =>
    event.kind === 'transient'
      ? {
          kind: 'transient',
          component: event.component,
          atMs: resolvePositionMs(event.at, landmarks),
        }
      : {
          kind: 'murmur',
          component: event.component,
          startMs: resolvePositionMs(event.from, landmarks),
          endMs: resolvePositionMs(event.to, landmarks),
          shape: event.shape,
        },
  );
  const start = (m: BeatMark) => (m.kind === 'transient' ? m.atMs : m.startMs);
  marks.sort((a, b) => start(a) - start(b));

  return { bpm, cycleMs, s2Ms: landmarks.S2, marks };
}
