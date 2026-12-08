# 3D Torso Viewer & Pin-Drop Design

Covers the Three.js anatomical torso viewer, 2D/3D auscultation landmark overlays, interactive
pin-dropping and stethoscope dragging, and integration with the spatial auscultation audio engine.

## 1. Goals

- Render an interactive 3D anatomical torso (`Auscultation_Torso_v1.glb`) in the browser using
  Three.js (`WebGLRenderer`, `GLTFLoader`, `OrbitControls`) with dark/light theming and wireframe
  inspection.
- Anchor the four standard precordial auscultation sites (`aortic`, `pulmonic`, `tricuspid`,
  `mitral`) to the 3D model using embedded GLTF nodes when present, falling back to schema-defined
  coordinates.
- Project 3D landmarks into responsive 2D DOM overlay buttons while keeping clickable 3D markers and
  camera-billboarded rings synchronized on the mesh.
- Support both discrete **pin-dropping** (click-to-place surface marker + coordinate inspection) and
  continuous **stethoscope dragging** across the chest wall without fighting `OrbitControls`.
- Feed model-local 3D coordinates into the pure spatial engine (`src/engine/spatial.ts`) so valve
  weights, tissue lowpass absorption, distance attenuation, and stereo panning update audio in real
  time.

Non-goals in the current implementation: multi-pin comparison history, dynamic respiratory chest
wall animation, and persistence of custom user pins across reloads.

## 2. Vocabulary

| Term                  | Meaning                                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Model Local Space** | Coordinate space of the unscaled GLTF root (`modelRoot`). `src/data/spatial.json` landmarks and `PinDropData.modelPosition` use this. |
| **Torso Group Space** | Normalized scene group (`torsoGroup`) containing the scaled/centered torso, 3D markers, and dropped pin. Rotates with auto-rotate.    |
| **World Space**       | Three.js scene coordinate space after `torsoGroup` transforms (`PinDropData.worldPosition`).                                          |
| **Anchor Node**       | Named object inside the GLB (`ANCHOR_AORTIC_VALVE`, etc.) queried via `getObjectByName`.                                              |
| **Pin Drop**          | Deliberate click/tap raycasting the torso mesh to place a red surface marker and report exact coordinates.                            |
| **Stethoscope Drag**  | Continuous pointer-drag mode that locks `OrbitControls` while dragging on the mesh to sweep spatial audio live across the chest.      |
| **Spatial Config**    | Zod-validated JSON (`src/data/spatial.json`) defining the 4 valve coordinates and thoracic acoustic propagation parameters.           |

## 3. Module layout

```
public/
└── Auscultation_Torso_v1.glb   GLTF binary torso mesh + optional anchor nodes
test-3d/
├── types.ts                    Viewer, landmark, and PinDropData TypeScript interfaces
└── test-3d.ts                  Torso3DViewer class (Three.js scene, raycasting, pin-drop)
src/
├── data/
│   ├── spatial.json            Validated SpatialConfig (acoustics + 4 valve positions)
│   ├── locations.json          Per-valve EQ, component gains, and sample overrides
│   └── index.ts                Parses JSON against Zod schemas at import time
├── engine/
│   ├── schema/audio.ts         SpatialLandmarkSchema, SpatialAcousticsSchema, SpatialConfigSchema
│   └── spatial.ts              Pure calculateSpatialAuscultation() math (zero DOM/Three.js)
├── audio/
│   ├── graph.ts                AudioGraph: masterGain -> spatialFilter -> spatialGain -> panner -> compressor
│   └── player.ts               CardiacAudioPlayer consuming location + spatial parameters
├── store/
│   └── torsoAudioStore.ts      Zustand store bridging PinDropData coordinates to CardiacAudioPlayer
└── components/
    └── torso-3d/
        └── Torso3DPage.tsx     React page hosting Torso3DViewer, overlays, HUD, and shortcuts
```

`src/engine/spatial.ts` remains pure TypeScript with zero Three.js or DOM imports. `Torso3DPage`
owns the React lifecycle and subscribes to `useTorsoAudioStore`, while `Torso3DViewer` encapsulates
all Three.js scene objects, event listeners, and animation frames.

## 4. 3D scene, normalization, and coordinate spaces

### 4.1 Renderer, camera, and lighting

`Torso3DViewer` (`test-3d/test-3d.ts`) initializes:

- **Scene**: `THREE.Scene` with background `0x121212` (dark mode) or `0xf4f4f5` (light mode). The
  viewer starts dark; `Torso3DPage` then matches it to the app-wide theme (`useIsDark`) by calling
  `toggleDarkMode()` when they differ.
- **Camera**: `THREE.PerspectiveCamera(65, aspect, 0.1, 1000)` positioned at `(0, 0, 5.8)`.
- **Renderer**: `THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })`,
  pixel ratio capped at `Math.min(window.devicePixelRatio, 2)`, and `PCFSoftShadowMap` shadows
  enabled.
- **OrbitControls**: `enableDamping = true`, `dampingFactor = 0.06`, `minDistance = 2.5`,
  `maxDistance = 10.0`, `target = (0, 0, 0)`.
- **Rotation Lock**: When `lockRotation` is enabled, polar angle is clamped to
  `[0.35 * Math.PI, 0.62 * Math.PI]` and azimuth angle to `[-0.32 * Math.PI, 0.32 * Math.PI]`. When
  unlocked (default), polar angle spans `[0.1, Math.PI - 0.1]` with unrestricted azimuth.
- **Lighting rig**:
  - `ambientLight`: `AmbientLight(0xffffff, 0.85)`
  - `keyLight`: `DirectionalLight(0xffffff, 2.0)` at `(5, 5, 5)` casting `2048x2048` shadows
    (`bias = -0.0005`)
  - `fillLight`: `DirectionalLight(0xffffff, 1.4)` at `(-5, -3, -4)`
  - `topLight`: `DirectionalLight(0xffffff, 1.0)` at `(0, 8, 2)`
  - `warmLight`: `PointLight(0xff9944, 0.9, 25)` at `(3, 1, 3)`
  - `coolLight`: `PointLight(0x4499ff, 0.7, 25)` at `(-3, 1, 3)`

### 4.2 GLTF loading and normalization

`loadModel(url)` loads `DEFAULT_MODEL_URL` (`${import.meta.env.BASE_URL}Auscultation_Torso_v1.glb`)
via `GLTFLoader`. If a custom `modelUrl` fails to load, it falls back once to `DEFAULT_MODEL_URL`
before invoking `onError`.

Once loaded, `modelRoot` is normalized using its world-aligned `THREE.Box3`:

```ts
maxDim = Math.max(size.x, size.y, size.z, 0.001);
targetScale = 5.6 / maxDim;
modelRoot.scale.setScalar(targetScale);
modelRoot.position.set(-center.x * targetScale, -center.y * targetScale, -center.z * targetScale);
```

All child `THREE.Mesh` nodes receive `castShadow = true` and `receiveShadow = true`; any
`MeshStandardMaterial` is configured with `roughness = 0.7`, `metalness = 0.1`, and
`side = THREE.DoubleSide`. `modelRoot` is added to `torsoGroup`.

### 4.3 Why three coordinate spaces are tracked

Because `modelRoot` is scaled and shifted at load time and `torsoGroup` can rotate during
auto-rotation (`rotation.y += 0.005` per frame), raw world coordinates vary with normalization and
spin angle. Pin-drop and spatial audio therefore distinguish:

- **`modelPosition`**: `modelRoot.worldToLocal(point)`. Invariant to auto-rotation and box scaling;
  matches `src/data/spatial.json` landmarks and is the coordinate passed to
  `calculateSpatialAuscultation()`.
- **`torsoPosition`**: `torsoGroup.worldToLocal(point)`. Used to parent `pinMarkerGroup` and valve
  `markerGroup` objects so markers stay attached to the chest during rotation.
- **`worldPosition`**: Hit point in scene world space (`hit.point`).

## 5. Auscultation landmarks and 2D/3D overlays

`AUSCULTATION_POINTS` in `test-3d/test-3d.ts` defines the four precordial sites, pulling labels and
landmark descriptions from `locationsRecord` and coordinates from `spatialConfig.landmarks` (with
hardcoded fallbacks):

| ID          | GLTF Anchor Node         | Default Model Position  | Marker Color |
| ----------- | ------------------------ | ----------------------- | ------------ |
| `aortic`    | `ANCHOR_AORTIC_VALVE`    | `[-0.08, 1.442, 0.264]` | `#ef4444`    |
| `pulmonic`  | `ANCHOR_PULMONIC_VALVE`  | `[0.205, 1.446, 0.278]` | `#3b82f6`    |
| `tricuspid` | `ANCHOR_TRICUSPID_VALVE` | `[0.004, 1.109, 0.316]` | `#10b981`    |
| `mitral`    | `ANCHOR_MITRAL_VALVE`    | `[0.321, 1.023, 0.299]` | `#a855f7`    |

During `setupAuscultationPoints()`:

1. `modelRoot.getObjectByName(def.anchorNodeName)` is queried. If found, `anchorObj.getWorldPosition(worldPos)`
   provides the anchor position; otherwise `def.defaultPosition` is transformed through
   `torsoGroup.localToWorld(worldPos)`.
2. A `markerGroup` (`marker_<id>`) is placed at `torsoGroup.worldToLocal(worldPos)` containing:
   - `markerSphere`: `SphereGeometry(0.045, 20, 20)` with `userData = { auscultationPointId: def.id, type: 'marker' }`.
     Scales to `1.4` (and turns `0xffffff`) when selected, `1.2` when hovered, and `1.0` otherwise.
   - `markerRing`: `RingGeometry(0.065, 0.085, 32)` at `z = 0.01`, billboarded every frame via
     `markerRing.quaternion.copy(camera.quaternion)` and pulsed with
     `Math.sin(timestamp * 0.003 + (isSelected ? 2 : 0)) * 0.15 + 1.0` (multiplied by `1.3` when
     selected).
3. Every animation frame, `updateButtonPositions()` projects each `markerGroup`'s world position with
   `pos.clone().project(camera)`:
   - Visibility: `projected.z < 1.0`
   - Pixel coordinates: `x = (projected.x * 0.5 + 0.5) * width`, `y = (-projected.y * 0.5 + 0.5) * height`
   - Registered DOM containers (`registerButtonElement`) are positioned via `left` / `top` and
     toggled between `display: flex` and `display: none`.

Selecting a point via `selectAuscultationPoint(id)` also calls `dropPinAtCoordinates(pos[0], pos[1], pos[2])`
using `inst.definition.defaultPosition` so the pin marker and spatial audio engine immediately snap
to that valve's calibrated coordinate.

## 6. Pin-dropping and stethoscope drag

### 6.1 Surface pin marker

`initPinMarker()` creates `pinMarkerGroup` (`name = 'pinDropMarker'`, initially `visible = false`)
parented to `torsoGroup`:

- `pinSphere`: `SphereGeometry(0.045, 24, 24)`, `MeshBasicMaterial({ color: 0xef4444, depthTest: true })`
- `pinCore`: `SphereGeometry(0.018, 16, 16)`, `MeshBasicMaterial({ color: 0xffffff, depthTest: true })`
- `pinRing`: `RingGeometry(0.065, 0.095, 32)`, `MeshBasicMaterial({ color: 0xef4444, side: DoubleSide, transparent: true, opacity: 0.85 })` at `z = 0.01`

When visible, `pinRing` billboards toward `camera.quaternion` and pulses at
`Math.sin(timestamp * 0.005) * 0.18 + 1.0`.

In `applyPinDrop(hit, isDrag)`, the visual marker is placed at
`hit.point + hitNormal * 0.015` (converted to `torsoGroup` local space) to avoid mesh clipping and
z-fighting. Programmatic `dropPinAtCoordinates(x, y, z)` places the marker directly at the
transformed `torsoPos` with `normal: [0, 0, 1]` and `distance: 0`.

### 6.2 Pointer interaction & click-vs-drag discrimination

Pointer handlers on `renderer.domElement` coordinate three behaviors:

1. **Hover (`pointermove`)**:
   - Raycasts the 4 `markerSphere` meshes first; hits set `hoveredPointId` and cursor `'pointer'`.
   - If `isDraggingStethoscope && isStethoscopeDragMode`, calls `dropPinAtScreen(clientX, clientY, true)`
     continuously and exits early.
   - Otherwise, if pin-drop is enabled, raycasts `modelRoot` recursively and sets cursor
     `'crosshair'` when any `THREE.Mesh` is hit (`'default'` otherwise).
2. **Stethoscope Drag Start (`pointerdown`)**:
   - Records `pointerDownPos` and `pointerDownTime = performance.now()`.
   - When `isStethoscopeDragMode` is enabled and `dropPinAtScreen(clientX, clientY, true)` hits a
     mesh on `modelRoot`, sets `isDraggingStethoscope = true` and disables `OrbitControls`
     (`controls.enabled = false`) so dragging sweeps across the chest rather than rotating the
     camera. Clicking empty background leaves `controls.enabled` active so orbiting still works.
3. **Click Selection / Pin Drop (`pointerup`)**:
   - Ends stethoscope drag if active and restores `controls.enabled = !isRotationLocked`.
   - Discriminates clicks from camera-orbit drags: if pointer moved more than `6` px (`Math.hypot(dx, dy) > 6`)
     or held longer than `600` ms, ignores the click.
   - Otherwise, checks `markerSphere` intersections first (calling `selectAuscultationPoint(hitId)`),
     then if `isPinDropEnabledState` is `true`, calls `dropPinAtScreen(clientX, clientY, false)`.

### 6.3 PinDropData & reporting

Every drop constructs a `PinDropData` object rounded to 4 decimal places (`Number(v.toFixed(4))`):

```ts
export interface PinDropData {
  modelPosition: [number, number, number];
  torsoPosition: [number, number, number];
  worldPosition: [number, number, number];
  normal: [number, number, number];
  distance: number;
}
```

- **Console reporting**: Discrete drops (`isDrag === false`) call `reportPinDrop()`, logging a
  `console.group` DevTools entry (`'📍 Model Pin Dropped'`) with `modelPosition`, a copy-paste
  `[x, y, z]` array, `torsoPosition`, `worldPosition`, `normal`, and `distance`.
- **Callbacks**: Drag updates invoke `onStethoscopeMove?.(pinData)` (falling back to `onPinDrop` if
  unset); discrete drops invoke `onPinDrop?.(pinData)` (falling back to `onStethoscopeMove` if
  unset).

## 7. Spatial acoustics integration

When `onPinDrop` or `onStethoscopeMove` fires in `Torso3DPage`, it passes `data.modelPosition` to
`useTorsoAudioStore.getState().applySpatialPosition(modelPosition)`, which runs
`calculateSpatialAuscultation(modelPosition, locationsRecord, spatialConfig)` in
`src/engine/spatial.ts`:

- **Valve weights** (Gaussian radiation over the 4 landmarks):
  $$w_i^{\text{raw}} = \exp\!\left(-\frac{d_i^2}{2\sigma^2}\right), \quad w_i = \frac{w_i^{\text{raw}}}{\sum_j w_j^{\text{raw}}}$$
  (falls back to `1` for `nearestId` and `0` for others if $\sum w_j^{\text{raw}} \le 10^{-6}$).
- **Distance attenuation**:
  $$\text{spatialGain} = \text{clamp}\!\left(\frac{1}{1 + (d_{\min} / \text{falloffHalfDist})^{2.4}},\, 0,\, 1\right)$$
- **Soft-tissue lowpass absorption**:
  $$\text{tissueLowpassHz} = \text{round}\!\left(\text{minFilterHz} + (\text{maxFilterHz} - \text{minFilterHz}) \cdot \exp\!\left(-\frac{d_{\min}}{\text{filterRollOffDist}}\right)\right)$$
- **Stereo panning**:
  $$\text{stereoPan} = \text{clamp}(\text{round}_3(x \cdot \text{stereoPanScale}),\, -0.35,\, 0.35)$$
- **Blended `effectiveLocation`**: Computes a weighted average of `locationsRecord` gains, filters,
  and per-component `gain`, `playbackRate`, and `filter`, while inheriting `id`, `label`,
  `landmark`, and `samples` from the nearest valve.

`torsoAudioStore` updates the player via `player.setLocation(spatial.effectiveLocation)` and
`player.setSpatialParameters({ gain, lowpassHz, pan })`, which `AudioGraph` (`src/audio/graph.ts`)
ramps smoothly over `25 ms` through `masterGainNode -> spatialFilterNode -> spatialGainNode -> pannerNode -> compressorNode -> destination`.

## 8. Schemas and runtime contracts

The data-driven spatial configuration is defined in `src/engine/schema/audio.ts`:

```ts
export const SpatialLandmarkSchema = z.object({
  id: LocationIdSchema, // 'aortic' | 'pulmonic' | 'tricuspid' | 'mitral'
  label: z.string(),
  position: z.tuple([z.number(), z.number(), z.number()]).readonly(),
});

export const SpatialAcousticsSchema = z
  .object({
    sigma: z.number().min(0.01).max(1.0).default(0.16),
    falloffHalfDist: z.number().min(0.05).max(2.0).default(0.35),
    maxFilterHz: z.number().min(1000).max(20000).default(3800),
    minFilterHz: z.number().min(50).max(1000).default(320),
    filterRollOffDist: z.number().min(0.05).max(2.0).default(0.3),
    stereoPanScale: z.number().min(0).max(2.0).default(0.8),
  })
  .refine((a) => a.minFilterHz < a.maxFilterHz, {
    message: 'minFilterHz must be lower than maxFilterHz',
    path: ['minFilterHz'],
  });

export const SpatialConfigSchema = z
  .object({
    version: z.string().default('1.0.0'),
    description: z.string().optional(),
    acoustics: SpatialAcousticsSchema,
    landmarks: z.array(SpatialLandmarkSchema).min(4),
  })
  .refine((c) => new Set(c.landmarks.map((l) => l.id)).size >= 4, {
    message: 'landmarks must include all 4 unique valve areas',
    path: ['landmarks'],
  });
```

`TorsoViewerOptions` (`test-3d/types.ts`) configures `Torso3DViewer` at runtime (`modelUrl`,
`initialPoint`, `enableAutoRotate`, `lockRotation`, `isDarkMode`, `enablePinDrop`,
`enableStethoscopeDrag`, and lifecycle/interaction callbacks).

## 9. State, UI controls, and keyboard shortcuts

### 9.1 `useTorsoAudioStore` (`src/store/torsoAudioStore.ts`)

Holds `isPlaying`, `soundSetId` (default `'normal-s1-s2'`), `bpm` (`72`, clamped `30..220`),
`volume` (`80`, clamped `0..100`), and `spatialMetrics` (`nearestValveLabel`, `nearestPct`,
`tissueLowpassHz`, `spatialGainPct`, or `null`). Lazily creates a looping `CardiacAudioPlayer`
preloaded with `manifest`.

### 9.2 `Torso3DPage` (`src/components/torso-3d/Torso3DPage.tsx`)

Served at `/3d` and `/torso` (`src/App.tsx`):

- **Top Audio Bar**: Play/Pause (`Auscultate` / `Pause`), Condition selector (`TORSO_SOUND_SETS`),
  BPM slider (`40..160`), and Volume slider (`0..100%`).
- **Stethoscope & Coordinates HUD** (top-left, collapsible): Visible whenever `pinData` is present;
  displays nearest valve + proximity %, spatial level %, tissue lowpass Hz, surface normal, local
  model `[x, y, z]`, a **Copy Model Coordinates** button, and a **Clear Pin** button.
- **Clinical Information Card** (bottom-right, collapsible/closable): Shows anatomical landmark,
  auscultatory acoustics, clinical highlights, and primary pathology for `selectedPoint`.
- **Bottom Controls Dock**: The 4 valve preset buttons plus toggles for Pin Drop, Stethoscope Drag,
  Clinical Info, Reset Camera, Auto-Rotate, Rotation Lock, Wireframe, and Dark/Light mode (which
  switches the app-wide theme, the same as the header's theme switch).
- **Keyboard Shortcuts** (ignored when modifier keys are held or focus is inside `<input>`,
  `<textarea>`, or `<select>`):

| Key          | Action                       | Key | Action                      |
| ------------ | ---------------------------- | --- | --------------------------- |
| `Space`, `S` | Play / Pause auscultation    | `R` | Reset camera & torso spin   |
| `1`, `A`     | Select Aortic area           | `W` | Toggle wireframe            |
| `2`, `P`     | Select Pulmonic area         | `D` | Toggle pin-drop mode        |
| `3`, `T`     | Select Tricuspid area        | `C` | Clear pin & spatial metrics |
| `4`, `M`     | Select Mitral area           | `I` | Toggle clinical info card   |
| `L`          | Toggle stethoscope drag mode |     |                             |

## 10. Testing

- **Pin-drop & raycasting tests** (`test-3d/pin-drop.test.ts`): Mocks `WebGLRenderer` and spies on
  `GLTFLoader.prototype.load` with a synthetic `BoxGeometry` mesh and `ANCHOR_AORTIC_VALVE` node to
  verify `dropPinAtCoordinates()`, console reporting, `dropPinAtScreen()`, `clearPin()`,
  `togglePinDrop()`, click-vs-drag discrimination (`> 6 px`), continuous `onStethoscopeMove`
  dragging, and non-redundant callback routing between `onPinDrop` and `onStethoscopeMove`.
- **Schema tests** (`src/data/data.test.ts`): Validates `src/data/spatial.json` against
  `SpatialConfigSchema` and `src/data/locations.json` against `LocationsSchema`.
- **Spatial engine tests** (`src/engine/spatial.test.ts`): Verifies Euclidean distance, valve
  dominance at aortic/mitral sites, midpoint blending, distance attenuation/lowpass roll-off, stereo
  panning, and custom `SpatialConfig` overrides.
- **Store tests** (`src/store/torsoAudioStore.test.ts`): Injects a mock `CardiacAudioPlayer` via
  `setTorsoPlayerInstance()` to verify playback toggling, error handling, BPM/volume clamping, and
  `applySpatialPosition` / `resetSpatialMetrics`.
- **UI tests** (`src/components/torso-3d/Torso3DPage.test.tsx`): Mocks `Torso3DViewer` in jsdom to
  verify control rendering, unmount `destroy()`, keyboard shortcuts (including ignoring `Ctrl`/`Meta`
  chords), and store updates.
- **Spatial Tuner UI tests** (`src/components/audio-tuner/SpatialTunerPanel.test.tsx`): Covers
  `SpatialConfig` JSON validation, import/export, sliders, and valve audition via `useSpatialStore`.

## 11. Implementation notes & boundaries

- `Torso3DViewer` currently lives in `test-3d/` (outside `src/`), which is included in
  `tsconfig.json` (`"include": ["src", "test-3d"]`) for `tsc` and ESLint, while Vitest v8 coverage
  targets `src/**/*.{ts,tsx}`.
- `test-3d/test-3d.ts` imports `locationsRecord` and `spatialConfig` from `src/data/`, and
  `Torso3DPage.tsx` imports `Torso3DViewer` directly from `../../../test-3d/test-3d` rather than
  through `src/store/`.
- `test-3d/README.md` mentions a standalone `/test-3d/` HTML entry, whereas the active entry route
  in `src/App.tsx` is `/3d` (or `/torso`).
