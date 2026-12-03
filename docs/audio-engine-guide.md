# Audio Engine & Tuner Developer Guide

## Architecture & Folder Boundaries

Dependencies flow strictly one way (`data → engine → audio → store → components`):

```mermaid
flowchart LR
  Data["src/data/ - JSON presets & manifest"] --> Engine["src/engine/ - Pure timing & spatial logic"]
  Engine --> Audio["src/audio/ - Lookahead player & Web Audio"]
  Audio --> Store["src/store/ - Zustand state & player bridge"]
  Store --> UI["src/components/audio-tuner/ - Tuner & Spatial UI"]
```

- **`src/data/`**: Static JSON presets (`manifest.json`, `locations.json`, `spatial.json`, `sound-sets/*.json`) parsed against Zod schemas at import time.
- **`src/engine/`**: Pure TypeScript (zero DOM, zero Web Audio) runnable headlessly in Node/Vitest, including Zod schemas under `schema/`.
- **`src/audio/`**: Exclusive owner of Web Audio (`context.ts` lifecycle, `loader.ts` sample fetching/decoding, `graph.ts` node routing, `player.ts` lookahead loop).
- **`src/store/`**: Zustand stores (`tunerStore.ts`, `spatialStore.ts`, `quizStore.ts`) managing state and driving `CardiacAudioPlayer`.
- **`src/components/audio-tuner/`**: React UI bound solely to `src/store/` (never imports `engine/` or `audio/` directly).

## Playback & Signal Flow

`CardiacAudioPlayer` runs a `25 ms` interval with a `100 ms` lookahead window anchored to `AudioContext.currentTime`:

```mermaid
flowchart LR
  Beats["beats.ts - Beat stream"] --> Cycle["cycle.ts - S1/S2 landmarks"]
  Resolve["resolve.ts - Gains, filters, samples"] --> Sched["scheduler.ts + envelope.ts"]
  Cycle --> Sched
  Sched --> Voice["Source -> Voice HP/LP & Gain"]
  Voice --> Graph["graph.ts - Master -> Spatial LP/Gain -> Pan -> Limiter"]
```

## Key Files

| Area            | File                                                                                                                               | Role                                                                                            |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **Schemas**     | [`src/engine/schema/audio.ts`](../src/engine/schema/audio.ts)                                                                      | Zod schemas & bounds for sound sets, rhythms, locations, and spatial config.                    |
| **Timing**      | [`beats.ts`](../src/engine/beats.ts), [`cycle.ts`](../src/engine/cycle.ts)                                                         | Generates regular, AFib, blocked, and ramp beats; maps BPM to `S1`/`S2`/`nextS1`.               |
| **Scheduling**  | [`resolve.ts`](../src/engine/resolve.ts), [`scheduler.ts`](../src/engine/scheduler.ts), [`envelope.ts`](../src/engine/envelope.ts) | Resolves site overrides/trims, gates `S4` on `atrialKick`, and builds anti-click murmur curves. |
| **Spatial**     | [`src/engine/spatial.ts`](../src/engine/spatial.ts)                                                                                | Maps 3D probe coordinates to valve weights, tissue lowpass, distance gain, and pan.             |
| **Web Audio**   | [`player.ts`](../src/audio/player.ts), [`graph.ts`](../src/audio/graph.ts), [`loader.ts`](../src/audio/loader.ts)                  | Preloads manifest WAVs (`BASE_URL`-aware), schedules voices, and ramps output parameters.       |
| **Tuner State** | [`tunerStore.ts`](../src/store/tunerStore.ts), [`spatialStore.ts`](../src/store/spatialStore.ts)                                   | Shares one `CardiacAudioPlayer` across the Sound Set and Spatial tabs.                          |
| **Tuner UI**    | [`AudioTuner.tsx`](../src/components/audio-tuner/AudioTuner.tsx)                                                                   | Persistent transport bar above Sound Set/Filter and 3D Spatial tabs.                            |

## How It Connects to the UI

Three screens consume the audio engine, each through its own controller:

- **Audio Tuner (`/audio-tuner`)**: [`AudioTuner.tsx`](../src/components/audio-tuner/AudioTuner.tsx) binds to [`useTunerStore`](../src/store/tunerStore.ts) and [`useSpatialStore`](../src/store/spatialStore.ts). Both tabs share one `CardiacAudioPlayer` and transport bar for live editing of sound sets, filters, rhythms, and spatial parameters.
- **Quiz (`/quiz`)**: [`QuizPage.tsx`](../src/components/quiz/QuizPage.tsx) and [`QuizQuestion.tsx`](../src/components/quiz/QuizQuestion.tsx) call `playSound()` / `stopSound()` on [`useQuizStore`](../src/store/quizStore.ts), which plays each question's `soundSet` and `bpm` on a loop via its own `CardiacAudioPlayer`.
- **3D Torso Explorer (`/3d`)**: [`Torso3DPage.tsx`](../src/components/torso-3d/Torso3DPage.tsx) embeds `Torso3DViewer` (`test-3d/test-3d.ts`) and binds to [`useTorsoAudioStore`](../src/store/torsoAudioStore.ts), feeding stethoscope drag and pin-drop coordinates into `calculateSpatialAuscultation()` to update the player's location, spatial gain, tissue filter, and stereo pan in real time.

## Adding Audio Assets & Presets

1. Drop `.wav` files in `public/sounds/` and register them in [`src/data/manifest.json`](../src/data/manifest.json).
2. Add a JSON file in `src/data/sound-sets/` matching `SoundSetSchema` (auto-discovered by `src/data/index.ts`).
3. Run `npm test`—[`src/data/data.test.ts`](../src/data/data.test.ts) validates all JSON files and sample references automatically.

## Verification

```sh
npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
```
