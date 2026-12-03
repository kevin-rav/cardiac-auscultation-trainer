import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SoundSet } from '../engine/schema';
import { CardiacAudioPlayer } from './player';
import { MockAudioBuffer, MockAudioContext, MockAudioParam } from './test-mocks';

describe('CardiacAudioPlayer', () => {
  let mockCtx: MockAudioContext;
  let player: CardiacAudioPlayer;

  const testSoundSet: SoundSet = {
    id: 'normal-s1-s2',
    label: 'Normal S1-S2',
    events: [
      {
        kind: 'transient',
        component: 'S1',
        sample: 's1-apex',
        at: { anchor: 'S1' },
        gain: 1.0,
        playbackRate: 1.0,
      },
      {
        kind: 'transient',
        component: 'S2',
        sample: 's2-base',
        at: { anchor: 'S2' },
        gain: 0.9,
        playbackRate: 1.0,
      },
    ],
  };

  beforeEach(() => {
    vi.useFakeTimers();
    mockCtx = new MockAudioContext();
    player = new CardiacAudioPlayer(
      testSoundSet,
      undefined,
      undefined,
      mockCtx as unknown as AudioContext,
    );

    // Provide mock audio buffers for s1-apex and s2-base
    const loader = player.getSampleLoader();
    loader.setBuffer('s1-apex', new MockAudioBuffer() as unknown as AudioBuffer);
    loader.setBuffer('s2-base', new MockAudioBuffer() as unknown as AudioBuffer);
  });

  afterEach(() => {
    player.dispose();
    vi.useRealTimers();
  });

  it('initializes with paused state and correct defaults', () => {
    expect(player.getIsPlaying()).toBe(false);
    expect(player.getBpm()).toBe(72);
    expect(player.getVolume()).toBe(1);
  });

  it('starts lookahead playback and triggers voice source nodes', async () => {
    await player.play();
    expect(player.getIsPlaying()).toBe(true);

    // Initial tick should have triggered voices for the first beat
    expect(mockCtx.createdSourceNodes.length).toBeGreaterThanOrEqual(1);

    const firstSource = mockCtx.createdSourceNodes[0];
    expect(firstSource).toBeDefined();
    expect(firstSource?.start).toHaveBeenCalled();
  });

  it('stops all active voices cleanly with gain ramp', async () => {
    await player.play();
    expect(player.getIsPlaying()).toBe(true);

    player.stop();
    expect(player.getIsPlaying()).toBe(false);

    // Advance timers past the 15 ms stop window
    vi.advanceTimersByTime(25);
    for (const source of mockCtx.createdSourceNodes) {
      expect(source.stop).toHaveBeenCalled();
    }
  });

  it('updates BPM dynamically without throwing or resetting state', async () => {
    await player.play();
    player.setBpm(120);
    expect(player.getBpm()).toBe(120);
    expect(player.getIsPlaying()).toBe(true);
  });

  it('supports non-looping mode and schedules full beat before calling onEnded', async () => {
    const onEnded = vi.fn();
    player.setLoop(false);
    player.setOnEnded(onEnded);

    await player.play();
    expect(player.getIsPlaying()).toBe(true);
    // Both S1 and S2 of Beat 0 must be scheduled upfront so S1 ending cannot kill S2 early
    expect(mockCtx.createdSourceNodes.length).toBe(2);

    // End first voice only: player stays active until S2 also finishes
    mockCtx.createdSourceNodes[0]?.onended?.();
    expect(player.getIsPlaying()).toBe(true);
    expect(onEnded).not.toHaveBeenCalled();

    // End second voice
    mockCtx.createdSourceNodes[1]?.onended?.();
    expect(player.getIsPlaying()).toBe(false);
    expect(onEnded).toHaveBeenCalledOnce();
  });

  it('preserves in-progress beat when BPM changes mid-cycle', async () => {
    await player.play();
    expect(mockCtx.createdSourceNodes.length).toBe(1); // S1 at t=0

    // Change BPM mid-systole (e.g. at t=0.05) and advance to S2 (~0.395s at 72 BPM)
    player.setBpm(120);
    mockCtx.currentTime = 0.35;
    vi.advanceTimersByTime(350);

    // Original Beat 0 S2 plus subsequent 120 BPM beats should be scheduled
    expect(mockCtx.createdSourceNodes.length).toBeGreaterThanOrEqual(2);
  });

  it('loads and caches decoded custom audio data', async () => {
    const fakeData = new ArrayBuffer(64);
    const buffer = await player.loadAudioData('custom', fakeData);
    expect(buffer).toBeDefined();
    expect(player.getSampleLoader().getBuffer('custom')).toBe(buffer);
  });

  it('updates spatial audio parameters on the audio graph', () => {
    const graph = player.getAudioGraph();
    expect(graph.spatialGainNode).toBeDefined();
    expect(graph.spatialFilterNode).toBeDefined();

    player.setSpatialParameters({
      gain: 0.75,
      lowpassHz: 2500,
      pan: -0.2,
    });

    const gainParam = graph.spatialGainNode.gain as unknown as MockAudioParam;
    const filterParam = graph.spatialFilterNode.frequency as unknown as MockAudioParam;

    expect(gainParam.linearRampToValueAtTime).toHaveBeenCalledWith(0.75, expect.any(Number));
    expect(filterParam.linearRampToValueAtTime).toHaveBeenCalledWith(2500, expect.any(Number));
    if (graph.pannerNode) {
      const pannerParam = graph.pannerNode.pan as unknown as MockAudioParam;
      expect(pannerParam.linearRampToValueAtTime).toHaveBeenCalledWith(-0.2, expect.any(Number));
    }
  });
});
