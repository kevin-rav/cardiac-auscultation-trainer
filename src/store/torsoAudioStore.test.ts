import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CardiacAudioPlayer } from '../audio';
import { setTorsoPlayerInstance, useTorsoAudioStore } from './torsoAudioStore';

const playFn = vi.fn<() => Promise<void>>();
const stopFn = vi.fn();
const getIsPlayingFn = vi.fn<() => boolean>();
const setSoundSetFn = vi.fn();
const setBpmFn = vi.fn();
const setVolumeFn = vi.fn();
const setLocationFn = vi.fn();
const setSpatialParametersFn = vi.fn();

const mockPlayer = {
  play: playFn,
  stop: stopFn,
  getIsPlaying: getIsPlayingFn,
  setSoundSet: setSoundSetFn,
  setBpm: setBpmFn,
  setVolume: setVolumeFn,
  setLocation: setLocationFn,
  setSpatialParameters: setSpatialParametersFn,
  getSampleLoader: () => ({
    preloadManifest: vi.fn().mockResolvedValue(undefined),
  }),
};

describe('torsoAudioStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getIsPlayingFn.mockReturnValue(false);
    playFn.mockImplementation(() => {
      getIsPlayingFn.mockReturnValue(true);
      return Promise.resolve();
    });
    stopFn.mockImplementation(() => {
      getIsPlayingFn.mockReturnValue(false);
    });

    setTorsoPlayerInstance(mockPlayer as unknown as CardiacAudioPlayer);
    useTorsoAudioStore.setState({
      isPlaying: false,
      soundSetId: 'normal-s1-s2',
      bpm: 72,
      volume: 80,
      spatialMetrics: null,
    });
  });

  it('toggles playback on and off', async () => {
    await useTorsoAudioStore.getState().togglePlayback();
    expect(playFn).toHaveBeenCalledOnce();
    expect(useTorsoAudioStore.getState().isPlaying).toBe(true);

    await useTorsoAudioStore.getState().togglePlayback();
    expect(stopFn).toHaveBeenCalledOnce();
    expect(useTorsoAudioStore.getState().isPlaying).toBe(false);
  });

  it('handles rejected play() without throwing and keeps isPlaying false', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    playFn.mockRejectedValueOnce(new Error('AudioContext blocked'));

    await useTorsoAudioStore.getState().togglePlayback();
    expect(useTorsoAudioStore.getState().isPlaying).toBe(false);
    expect(warnSpy).toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('clamps BPM (30-220) and volume (0-100) and forwards to player', () => {
    const store = useTorsoAudioStore.getState();

    store.setBpm(10);
    expect(useTorsoAudioStore.getState().bpm).toBe(30);
    expect(setBpmFn).toHaveBeenLastCalledWith(30);

    store.setBpm(300);
    expect(useTorsoAudioStore.getState().bpm).toBe(220);
    expect(setBpmFn).toHaveBeenLastCalledWith(220);

    store.setVolume(-5);
    expect(useTorsoAudioStore.getState().volume).toBe(0);
    expect(setVolumeFn).toHaveBeenLastCalledWith(0);

    store.setVolume(150);
    expect(useTorsoAudioStore.getState().volume).toBe(100);
    expect(setVolumeFn).toHaveBeenLastCalledWith(1);
  });

  it('updates spatial metrics and player parameters on applySpatialPosition', () => {
    useTorsoAudioStore.getState().applySpatialPosition([0, 1.4, 0.25]);

    expect(setLocationFn).toHaveBeenCalled();
    expect(setSpatialParametersFn).toHaveBeenCalled();

    const metrics = useTorsoAudioStore.getState().spatialMetrics;
    expect(metrics).not.toBeNull();
    expect(metrics?.nearestPct).toBeGreaterThanOrEqual(0);
    expect(metrics?.tissueLowpassHz).toBeGreaterThan(0);

    useTorsoAudioStore.getState().resetSpatialMetrics();
    expect(useTorsoAudioStore.getState().spatialMetrics).toBeNull();
  });
});
