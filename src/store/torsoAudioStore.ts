import { create } from 'zustand';
import { CardiacAudioPlayer } from '../audio';
import { locationsRecord, manifest, PRESET_SOUND_SETS, spatialConfig } from '../data';
import type { SoundSet } from '../engine/schema';
import { calculateSpatialAuscultation, type Vector3Tuple } from '../engine/spatial';

export interface TorsoSpatialMetrics {
  nearestValveLabel: string;
  nearestPct: number;
  tissueLowpassHz: number;
  spatialGainPct: number;
}

export interface TorsoAudioState {
  isPlaying: boolean;
  soundSetId: string;
  bpm: number;
  volume: number;
  spatialMetrics: TorsoSpatialMetrics | null;

  togglePlayback: () => Promise<void>;
  stopPlayback: () => void;
  setSoundSetId: (id: string) => void;
  setBpm: (bpm: number) => void;
  setVolume: (volume: number) => void;
  applySpatialPosition: (modelPosition: Vector3Tuple) => void;
  resetSpatialMetrics: () => void;
}

export const TORSO_SOUND_SETS: readonly SoundSet[] = PRESET_SOUND_SETS;

const DEFAULT_SOUND_SET: SoundSet = PRESET_SOUND_SETS.find((s) => s.id === 'normal-s1-s2') ??
  PRESET_SOUND_SETS[0] ?? {
    id: 'normal-s1-s2',
    label: 'Normal S1-S2 Heart Sound',
    events: [],
  };

let playerInstance: CardiacAudioPlayer | null = null;
let preloaded = false;

export function setTorsoPlayerInstance(player: CardiacAudioPlayer | null): void {
  playerInstance = player;
  preloaded = player !== null;
}

function getOrCreatePlayer(
  state: Pick<TorsoAudioState, 'soundSetId' | 'bpm' | 'volume'>,
): CardiacAudioPlayer {
  if (!playerInstance) {
    const soundSet = PRESET_SOUND_SETS.find((s) => s.id === state.soundSetId) ?? DEFAULT_SOUND_SET;
    playerInstance = new CardiacAudioPlayer(soundSet, locationsRecord.aortic, manifest);
    playerInstance.setBpm(state.bpm);
    playerInstance.setVolume(state.volume / 100);
    playerInstance.setLoop(true);
  }
  if (!preloaded) {
    preloaded = true;
    void playerInstance
      .getSampleLoader()
      .preloadManifest(manifest)
      .catch((err: unknown) => {
        preloaded = false;
        console.warn('Audio preloading hitch:', err);
      });
  }
  return playerInstance;
}

export const useTorsoAudioStore = create<TorsoAudioState>((set, get) => ({
  isPlaying: false,
  soundSetId: DEFAULT_SOUND_SET.id,
  bpm: 72,
  volume: 80,
  spatialMetrics: null,

  togglePlayback: async () => {
    const state = get();
    const player = getOrCreatePlayer(state);
    if (player.getIsPlaying()) {
      player.stop();
      set({ isPlaying: false });
      return;
    }
    try {
      await player.play();
      set({ isPlaying: player.getIsPlaying() });
    } catch (err: unknown) {
      console.warn('Torso audio playback failed:', err);
      set({ isPlaying: false });
    }
  },

  stopPlayback: () => {
    if (playerInstance?.getIsPlaying()) {
      playerInstance.stop();
    }
    set({ isPlaying: false });
  },

  setSoundSetId: (id) => {
    const chosen = PRESET_SOUND_SETS.find((s) => s.id === id);
    if (!chosen) return;
    playerInstance?.setSoundSet(chosen);
    set({ soundSetId: chosen.id });
  },

  setBpm: (bpm) => {
    const clamped = Math.max(30, Math.min(220, Math.round(bpm)));
    playerInstance?.setBpm(clamped);
    set({ bpm: clamped });
  },

  setVolume: (volume) => {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    playerInstance?.setVolume(clamped / 100);
    set({ volume: clamped });
  },

  applySpatialPosition: (modelPosition) => {
    const player = getOrCreatePlayer(get());
    const spatial = calculateSpatialAuscultation(modelPosition, locationsRecord, spatialConfig);

    player.setLocation(spatial.effectiveLocation);
    player.setSpatialParameters({
      gain: spatial.spatialGain,
      lowpassHz: spatial.tissueLowpassHz,
      pan: spatial.stereoPan,
    });

    const nearestId = spatial.nearestValveId;
    const nearestPct = Math.round(spatial.valveWeights[nearestId] * 100);
    const nearestValveLabel = nearestId.charAt(0).toUpperCase() + nearestId.slice(1);

    set({
      spatialMetrics: {
        nearestValveLabel,
        nearestPct,
        tissueLowpassHz: spatial.tissueLowpassHz,
        spatialGainPct: Math.round(spatial.spatialGain * 100),
      },
    });
  },

  resetSpatialMetrics: () => {
    set({ spatialMetrics: null });
  },
}));
