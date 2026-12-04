# 3D Torso & Spatial Schema Examples

Examples of the Zod-validated JSON configs and runtime payloads used by the Three.js 3D torso
viewer (`test-3d/test-3d.ts`), pin-drop raycaster, and spatial auscultation engine
(`src/engine/spatial.ts`).

Notes:

- Landmark positions are expressed in **Model Local Space** (`modelRoot` coordinates on
  `Auscultation_Torso_v1.glb`), not normalized `torsoGroup` space, so they remain stable across
  `Box3` scaling and auto-rotation.
- Embedded GLTF anchor nodes (`ANCHOR_AORTIC_VALVE`, `ANCHOR_PULMONIC_VALVE`,
  `ANCHOR_TRICUSPID_VALVE`, `ANCHOR_MITRAL_VALVE`) position the 3D/2D valve markers when present in
  the `.glb`; `spatial.json` landmarks drive both `selectAuscultationPoint()` pin snapping and all
  `calculateSpatialAuscultation()` physics.

## 1. Spatial Config (`src/data/spatial.json`)

Validated by `SpatialConfigSchema` (`src/engine/schema/audio.ts`). Requires `minFilterHz < maxFilterHz`
and at least 4 landmarks covering all 4 unique `LocationId` values (`aortic`, `pulmonic`,
`tricuspid`, `mitral`).

### 1.1 Production baseline (`src/data/spatial.json`)

```json
{
  "version": "1.0.0",
  "description": "Anatomical valve coordinates on Auscultation_Torso_v1.glb and thoracic acoustic transmission physics",
  "acoustics": {
    "sigma": 0.16,
    "falloffHalfDist": 0.35,
    "maxFilterHz": 3800,
    "minFilterHz": 320,
    "filterRollOffDist": 0.3,
    "stereoPanScale": 0.8
  },
  "landmarks": [
    {
      "id": "aortic",
      "label": "Aortic Area (2nd ICS RSB)",
      "position": [-0.08, 1.442, 0.264]
    },
    {
      "id": "pulmonic",
      "label": "Pulmonic Area (2nd ICS LSB)",
      "position": [0.205, 1.446, 0.278]
    },
    {
      "id": "tricuspid",
      "label": "Tricuspid Area (4th-5th ICS LSB)",
      "position": [0.004, 1.109, 0.316]
    },
    {
      "id": "mitral",
      "label": "Mitral Area / Apex (5th ICS MCL)",
      "position": [0.321, 1.023, 0.299]
    }
  ]
}
```

### 1.2 Custom-tuned acoustics example (wider radiation, heavier tissue damping)

Valid input for `SpatialTunerPanel` JSON import (`useSpatialStore.importJson()`):

```json
{
  "version": "1.0.0",
  "description": "Broader valve radiation with stronger off-site high-frequency absorption",
  "acoustics": {
    "sigma": 0.22,
    "falloffHalfDist": 0.4,
    "maxFilterHz": 4200,
    "minFilterHz": 240,
    "filterRollOffDist": 0.25,
    "stereoPanScale": 0.65
  },
  "landmarks": [
    {
      "id": "aortic",
      "label": "Aortic Area (2nd ICS RSB)",
      "position": [-0.08, 1.442, 0.264]
    },
    {
      "id": "pulmonic",
      "label": "Pulmonic Area (2nd ICS LSB)",
      "position": [0.205, 1.446, 0.278]
    },
    {
      "id": "tricuspid",
      "label": "Tricuspid Area (4th-5th ICS LSB)",
      "position": [0.004, 1.109, 0.316]
    },
    {
      "id": "mitral",
      "label": "Mitral Area / Apex (5th ICS MCL)",
      "position": [0.321, 1.023, 0.299]
    }
  ]
}
```

Schema bounds enforced by `SpatialAcousticsSchema`:

| Field               | Range           | Default | Meaning                                                |
| ------------------- | --------------- | ------- | ------------------------------------------------------ |
| `sigma`             | `0.01 .. 1.0`   | `0.16`  | Gaussian radiation spread around valve landmarks       |
| `falloffHalfDist`   | `0.05 .. 2.0`   | `0.35`  | Distance where spatial gain drops to 50%               |
| `maxFilterHz`       | `1000 .. 20000` | `3800`  | Tissue lowpass cutoff directly over a valve            |
| `minFilterHz`       | `50 .. 1000`    | `320`   | Asymptotic tissue lowpass cutoff far from the heart    |
| `filterRollOffDist` | `0.05 .. 2.0`   | `0.3`   | Exponential decay length for high-frequency absorption |
| `stereoPanScale`    | `0 .. 2.0`      | `0.8`   | Multiplier for `modelPosition[0]` (clamped `±0.35`)    |

## 2. Valve Location Profile (`src/data/locations.json` excerpt)

`calculateSpatialAuscultation()` blends component gains, playback rates, and filters across all four
entries in `locations.json` (validated by `LocationsSchema`) using `valveWeights`:

```json
{
  "id": "mitral",
  "label": "Mitral Area (Apex)",
  "landmark": "5th Intercostal Space, Left Midclavicular Line",
  "gain": 1.1,
  "filter": {
    "highpassHz": 40,
    "lowpassHz": 3000
  },
  "components": {
    "S1": { "gain": 1.45, "playbackRate": 0.96 },
    "S2": { "gain": 0.7 },
    "S3": { "gain": 1.5 },
    "S4": { "gain": 1.5 },
    "click": { "gain": 1.2 },
    "systolicMurmur": { "gain": 1.2 },
    "diastolicMurmur": { "gain": 1.3 }
  },
  "samples": {}
}
```

## 3. Runtime Pin-Drop Payloads (`PinDropData`)

Defined in `test-3d/types.ts` and emitted by `Torso3DViewer` callbacks (`onPinDrop`,
`onStethoscopeMove`) and `getLastPinDrop()`. All numeric fields are rounded to 4 decimal places.

### 3.1 Surface raycast drop (`dropPinAtScreen` / pointer click or drag)

Illustrative payload from clicking near the mitral apex (actual `torsoPosition`, `worldPosition`,
`normal`, and `distance` values depend on the loaded `Auscultation_Torso_v1.glb` bounding box and
camera raycast angle):

```json
{
  "modelPosition": [0.321, 1.023, 0.299],
  "torsoPosition": [0.6842, -0.3125, 0.6374],
  "worldPosition": [0.6842, -0.3125, 0.6374],
  "normal": [0.2418, -0.0512, 0.969],
  "distance": 5.1842
}
```

### 3.2 Programmatic coordinate snap (`dropPinAtCoordinates` / `selectAuscultationPoint`)

When selecting a preset valve button or calling `dropPinAtCoordinates(-0.08, 1.442, 0.264)`,
`Torso3DViewer` sets `normal` to `[0, 0, 1]` and `distance` to `0` (`torsoPosition` and
`worldPosition` below are illustrative):

```json
{
  "modelPosition": [-0.08, 1.442, 0.264],
  "torsoPosition": [-0.1705, 0.5807, 0.5628],
  "worldPosition": [-0.1705, 0.5807, 0.5628],
  "normal": [0, 0, 1],
  "distance": 0
}
```

## 4. Spatial Auscultation Output & Store HUD Metrics

Passing `PinDropData.modelPosition` (`[-0.08, 1.442, 0.264]`, directly on the aortic landmark) into
`calculateSpatialAuscultation()` with `src/data/locations.json` and `src/data/spatial.json`
produces a `SpatialAuscultationResult` of this shape (blended weights/gains below are rounded for
readability; exact JS floats have full double precision before `toFixed`):

```json
{
  "spatialGain": 1,
  "tissueLowpassHz": 3800,
  "stereoPan": -0.064,
  "valveWeights": {
    "aortic": 0.769,
    "pulmonic": 0.157,
    "tricuspid": 0.073,
    "mitral": 0.001
  },
  "nearestValveDistance": 0,
  "nearestValveId": "aortic",
  "effectiveLocation": {
    "id": "aortic",
    "label": "Aortic Area",
    "landmark": "2nd Intercostal Space, Right Sternal Border",
    "gain": 0.996,
    "filter": { "highpassHz": 78, "lowpassHz": 3680 },
    "components": {
      "S1": { "gain": 0.672, "playbackRate": 0.998 },
      "S2": { "gain": 1.294, "playbackRate": 1.034 },
      "S3": { "gain": 0.3, "playbackRate": 1 },
      "S4": { "gain": 0.3, "playbackRate": 1 },
      "click": { "gain": 0.315, "playbackRate": 1 },
      "systolicMurmur": { "gain": 1.242, "playbackRate": 1 },
      "diastolicMurmur": { "gain": 1.054, "playbackRate": 1 }
    },
    "samples": {}
  }
}
```

`useTorsoAudioStore.applySpatialPosition()` reduces this result into `TorsoSpatialMetrics` for the
Stethoscope HUD:

```json
{
  "nearestValveLabel": "Aortic",
  "nearestPct": 77,
  "tissueLowpassHz": 3800,
  "spatialGainPct": 100
}
```

## 5. `TorsoViewerOptions` Instantiation Example

Configuration passed by `Torso3DPage` (`src/components/torso-3d/Torso3DPage.tsx`) when constructing
`Torso3DViewer`:

```ts
const viewer = new Torso3DViewer(container, {
  modelUrl: DEFAULT_MODEL_URL,
  initialPoint: 'aortic',
  enableAutoRotate: false,
  lockRotation: false,
  isDarkMode: true,
  enablePinDrop: true,
  enableStethoscopeDrag: true,
  onPointSelected: (point) => setSelectedPoint(point),
  onPinDrop: (data) => {
    setPinData(data);
    applySpatialPosition(data.modelPosition);
  },
  onStethoscopeMove: (data) => {
    setPinData(data);
    applySpatialPosition(data.modelPosition);
  },
  onLoadingProgress: (percent) => setLoadingProgress(percent),
  onModelLoaded: () => {
    setIsLoaded(true);
    viewer.selectAuscultationPoint('aortic');
  },
  onError: (err) => setLoadError(err.message),
});
```
