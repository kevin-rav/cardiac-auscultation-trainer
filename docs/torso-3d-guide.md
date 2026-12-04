# 3D Torso & Pin-Drop Developer Guide

## Architecture & Folder Boundaries

3D rendering lives in `test-3d/`, spatial math and schemas live in `src/engine/`, audio synthesis
lives in `src/audio/`, and React mounts the viewer via `src/components/torso-3d/`:

```mermaid
flowchart LR
  Asset["public/Auscultation_Torso_v1.glb + src/data/spatial.json"] --> Viewer["test-3d/test-3d.ts - Three.js Scene & Pin-Drop"]
  Viewer -->|"modelPosition [x, y, z]"| Store["src/store/torsoAudioStore.ts - Zustand Bridge"]
  Data["src/data/locations.json + spatial.json"] --> Engine["src/engine/spatial.ts - Pure Spatial Physics"]
  Store --> Engine
  Engine -->|"effectiveLocation + spatial params"| Audio["src/audio/player.ts & graph.ts - Web Audio"]
  Store --> UI["src/components/torso-3d/Torso3DPage.tsx - React Overlay & Controls"]
  Viewer -->|"2D projected buttons & HUD state"| UI
```

- **`public/Auscultation_Torso_v1.glb`**: GLTF binary torso mesh loaded via `GLTFLoader` relative to
  `import.meta.env.BASE_URL`.
- **`test-3d/`**: Framework-agnostic Three.js wrapper (`Torso3DViewer` in `test-3d.ts`, interfaces in
  `types.ts`). Owns WebGL rendering, `OrbitControls`, `Raycaster`, 3D valve/pin markers, and 2D
  button projection.
- **`src/data/`**: `spatial.json` (calibrated valve coordinates and acoustic parameters) and
  `locations.json` (per-valve component modifiers), parsed against Zod schemas at import time.
- **`src/engine/`**: Pure TypeScript (`schema/audio.ts`, `spatial.ts`) with zero DOM or Three.js
  imports.
- **`src/store/torsoAudioStore.ts`**: Bridges `PinDropData.modelPosition` from `Torso3DViewer` into
  `calculateSpatialAuscultation()` and drives a looping `CardiacAudioPlayer`.
- **`src/components/torso-3d/Torso3DPage.tsx`**: Hosts the canvas container, 2D projected valve
  buttons, top audio bar, Stethoscope HUD, clinical info card, bottom dock, and keyboard shortcuts.

## Pin-Drop & Stethoscope Interaction Flow

Both discrete clicks (pin drops) and continuous drags (stethoscope sweep) convert screen pointer
coordinates into normalized `modelPosition` coordinates that drive real-time Web Audio filtering:

```mermaid
flowchart LR
  Pointer["Pointer Event (click or drag)"] --> Ray["Raycaster against markerSphere / modelRoot"]
  Ray -->|"hit.point + hit.normal"| Apply["applyPinDrop() -> PinDropData (rounded 4dp)"]
  Apply -->|"offset +0.015 along normal"| Marker["pinMarkerGroup (visible on torsoGroup)"]
  Apply -->|"modelPosition [x, y, z]"| Store["torsoAudioStore.applySpatialPosition()"]
  Store --> Spatial["calculateSpatialAuscultation()"]
  Spatial --> Player["player.setLocation() & setSpatialParameters()"]
```

- **Click vs. Orbit**: On `pointerup`, any pointer gesture that moved more than `6` px or lasted
  longer than `600` ms is treated as an `OrbitControls` drag and does not drop a pin.
- **Stethoscope Drag Lock**: When stethoscope drag mode is active (`L` or dock toggle) and
  `pointerdown` hits the torso mesh, `OrbitControls` is temporarily disabled until `pointerup` so
  dragging sweeps the red pin smoothly across the chest.

## Key Files

| Area               | File                                                                                                      | Role                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **3D Viewer**      | [`test-3d/test-3d.ts`](../test-3d/test-3d.ts)                                                             | `Torso3DViewer`: scene, lights, `Box3` normalization, anchor projection, raycasting, pin-drop API. |
| **3D Types**       | [`test-3d/types.ts`](../test-3d/types.ts)                                                                 | `AuscultationPointDefinition`, `AuscultationPointInstance`, `PinDropData`, `TorsoViewerOptions`.   |
| **Schemas**        | [`src/engine/schema/audio.ts`](../src/engine/schema/audio.ts)                                             | `SpatialLandmarkSchema`, `SpatialAcousticsSchema`, `SpatialConfigSchema`.                          |
| **Spatial Engine** | [`src/engine/spatial.ts`](../src/engine/spatial.ts)                                                       | `calculateSpatialAuscultation()` computing Gaussian valve weights, attenuation, lowpass, and pan.  |
| **Spatial Config** | [`src/data/spatial.json`](../src/data/spatial.json)                                                       | Calibrated valve `[x, y, z]` coordinates on `Auscultation_Torso_v1.glb` and thoracic physics.      |
| **Web Audio**      | [`src/audio/graph.ts`](../src/audio/graph.ts), [`player.ts`](../src/audio/player.ts)                      | `AudioGraph.setSpatialParameters()` ramping lowpass cutoff, spatial gain, and pan over `25 ms`.    |
| **Torso Store**    | [`src/store/torsoAudioStore.ts`](../src/store/torsoAudioStore.ts)                                         | `useTorsoAudioStore` managing playback, BPM/volume clamping, and `spatialMetrics` for the HUD.     |
| **Torso UI**       | [`src/components/torso-3d/Torso3DPage.tsx`](../src/components/torso-3d/Torso3DPage.tsx)                   | React viewport page at `/3d` and `/torso`, overlays, HUD, clinical card, and keyboard shortcuts.   |
| **Spatial Tuner**  | [`src/components/audio-tuner/SpatialTunerPanel.tsx`](../src/components/audio-tuner/SpatialTunerPanel.tsx) | 2D slider-based spatial calibration and JSON import/export panel under `/audio-tuner`.             |

## How It Connects to the UI

- **3D Torso Explorer (`/3d` or `/torso`)**: [`Torso3DPage.tsx`](../src/components/torso-3d/Torso3DPage.tsx)
  mounts `Torso3DViewer` inside `containerRef`, registers the four projected button containers via
  `registerButtonElement()`, and passes `onPinDrop` / `onStethoscopeMove` coordinates into
  `useTorsoAudioStore.applySpatialPosition()`. On unmount, it stops playback and calls
  `viewer.destroy()` to dispose Three.js geometries, materials, controls, and event listeners.
- **Audio Tuner — Spatial Tab (`/audio-tuner`)**: [`SpatialTunerPanel.tsx`](../src/components/audio-tuner/SpatialTunerPanel.tsx)
  binds to [`useSpatialStore`](../src/store/spatialStore.ts) so SMEs and developers can tune
  `sigma`, `falloffHalfDist`, `maxFilterHz`, `minFilterHz`, `filterRollOffDist`, and
  `stereoPanScale` with live telemetry and export updated `spatial.json` presets.

## Calibrating Valve Coordinates with Pin-Drop

The pin-drop tool was built to let developers inspect exact local GLTF surface coordinates directly
on the torso mesh:

1. Start the dev server (`npm run dev`) and open `/3d`.
2. Ensure **Pin Drop Mode** (`📍` or `D`) is enabled, and optionally lock rotation (`🔒`) or toggle
   stethoscope drag off (`L`) for single-click placement.
3. Click the anatomical landmark on the 3D chest mesh.
4. Read the coordinates from either:
   - The top-left **Stethoscope** HUD (`Model [x, y, z]` + **Copy Model Coordinates** button), or
   - The browser DevTools console group `📍 Model Pin Dropped`, which prints `Copy-paste array: [x, y, z]`.
5. Paste the `[x, y, z]` tuple into the corresponding entry in
   [`src/data/spatial.json`](../src/data/spatial.json) (`landmarks[].position`).
6. Run `npm test` — [`src/data/data.test.ts`](../src/data/data.test.ts) validates `spatial.json`
   against `SpatialConfigSchema` automatically.

## Verification

```sh
npm run typecheck && npm run lint && npm run format:check && npm test && npm run build
```
