import type {
  ComponentModifier,
  Filter,
  Location,
  LocationId,
  SpatialConfig,
  SpatialLandmark,
} from './schema';

export type Vector3Tuple = readonly [number, number, number];

export interface SpatialAuscultationResult {
  readonly spatialGain: number;
  readonly tissueLowpassHz: number;
  readonly stereoPan: number;
  readonly valveWeights: Readonly<Record<LocationId, number>>;
  readonly nearestValveDistance: number;
  readonly nearestValveId: LocationId;
  readonly effectiveLocation: Location;
}

const DEFAULT_LANDMARKS: readonly SpatialLandmark[] = [
  { id: 'aortic', label: 'Aortic Area (2nd ICS RSB)', position: [-0.08, 1.442, 0.264] },
  { id: 'pulmonic', label: 'Pulmonic Area (2nd ICS LSB)', position: [0.205, 1.446, 0.278] },
  { id: 'tricuspid', label: 'Tricuspid Area (4th-5th ICS LSB)', position: [0.004, 1.109, 0.316] },
  { id: 'mitral', label: 'Mitral Area / Apex (5th ICS MCL)', position: [0.321, 1.023, 0.299] },
];

export function calculateEuclideanDistance(p1: Vector3Tuple, p2: Vector3Tuple): number {
  return Math.hypot(p1[0] - p2[0], p1[1] - p2[1], p1[2] - p2[2]);
}

interface FilterAccumulator {
  hpSum: number;
  hpWeight: number;
  lpSum: number;
  lpWeight: number;
}

function accumulateFilter(
  acc: FilterAccumulator,
  filter: Filter | undefined,
  weight: number,
): void {
  if (filter?.highpassHz !== undefined) {
    acc.hpSum += filter.highpassHz * weight;
    acc.hpWeight += weight;
  }
  if (filter?.lowpassHz !== undefined) {
    acc.lpSum += filter.lowpassHz * weight;
    acc.lpWeight += weight;
  }
}

function resolveBlendedFilter(acc: FilterAccumulator): Filter | undefined {
  if (acc.hpWeight <= 0 && acc.lpWeight <= 0) return undefined;
  const highpassHz = acc.hpWeight > 0 ? Math.round(acc.hpSum / acc.hpWeight) : undefined;
  let lowpassHz = acc.lpWeight > 0 ? Math.round(acc.lpSum / acc.lpWeight) : undefined;
  if (highpassHz !== undefined && lowpassHz !== undefined && highpassHz >= lowpassHz) {
    lowpassHz = highpassHz + 1;
  }
  return {
    ...(highpassHz !== undefined ? { highpassHz } : {}),
    ...(lowpassHz !== undefined ? { lowpassHz } : {}),
  };
}

/**
 * Calculates continuous spatial auscultation properties based on stethoscope 3D coordinates.
 * Computes valve proximity weighting, soft-tissue acoustic lowpass absorption,
 * distance attenuation, stereo panning, and dynamic component blending.
 */
export function calculateSpatialAuscultation(
  stethoscopePos: Vector3Tuple,
  locations: Readonly<Record<LocationId, Location>>,
  config?: SpatialConfig | readonly SpatialLandmark[],
): SpatialAuscultationResult {
  const isConfig = config && 'acoustics' in config && 'landmarks' in config;
  const landmarks: readonly SpatialLandmark[] = isConfig
    ? config.landmarks
    : (config ?? DEFAULT_LANDMARKS);
  const acoustics = isConfig ? config.acoustics : undefined;

  const sigma = acoustics?.sigma ?? 0.16;
  const falloffHalfDist = acoustics?.falloffHalfDist ?? 0.35;
  const maxFilterHz = acoustics?.maxFilterHz ?? 3800;
  const minFilterHz = acoustics?.minFilterHz ?? 320;
  const filterRollOffDist = acoustics?.filterRollOffDist ?? 0.3;
  const panScale = acoustics?.stereoPanScale ?? 0.8;

  let nearestDist = Number.POSITIVE_INFINITY;
  let nearestId: LocationId = 'aortic';
  const rawWeights: Record<LocationId, number> = {
    aortic: 0,
    pulmonic: 0,
    tricuspid: 0,
    mitral: 0,
  };
  let totalRawWeight = 0;

  for (const lm of landmarks) {
    const dist = calculateEuclideanDistance(stethoscopePos, lm.position);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearestId = lm.id;
    }
    const weight = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    rawWeights[lm.id] = weight;
    totalRawWeight += weight;
  }

  const valveWeights: Record<LocationId, number> = {
    aortic: 0,
    pulmonic: 0,
    tricuspid: 0,
    mitral: 0,
  };
  const roundedWeights: Record<LocationId, number> = {
    aortic: 0,
    pulmonic: 0,
    tricuspid: 0,
    mitral: 0,
  };
  for (const lm of landmarks) {
    const w =
      totalRawWeight > 1e-6 ? rawWeights[lm.id] / totalRawWeight : lm.id === nearestId ? 1 : 0;
    valveWeights[lm.id] = w;
    roundedWeights[lm.id] = Number(w.toFixed(3));
  }

  // Distance attenuation and soft-tissue lowpass absorption
  const distRatio = Math.max(0, nearestDist) / falloffHalfDist;
  const spatialGain = Math.max(0, Math.min(1, 1 / (1 + Math.pow(distRatio, 2.4))));
  const tissueLowpassHz = Math.round(
    minFilterHz + (maxFilterHz - minFilterHz) * Math.exp(-nearestDist / filterRollOffDist),
  );
  const stereoPan = Math.max(
    -0.35,
    Math.min(0.35, Number((stethoscopePos[0] * panScale).toFixed(3))),
  );

  // Synthesize blended Location
  interface CompAccum {
    gain: number;
    rateSum: number;
    weightSum: number;
    filter: FilterAccumulator;
  }
  const compAccums: Record<string, CompAccum> = {};
  const locFilterAcc: FilterAccumulator = { hpSum: 0, hpWeight: 0, lpSum: 0, lpWeight: 0 };
  let blendedGain = 0;

  for (const lm of landmarks) {
    const w = valveWeights[lm.id];
    if (w <= 0) continue;
    const loc = locations[lm.id];

    blendedGain += loc.gain * w;
    accumulateFilter(locFilterAcc, loc.filter, w);

    for (const [comp, mod] of Object.entries(loc.components)) {
      const entry = (compAccums[comp] ??= {
        gain: 0,
        rateSum: 0,
        weightSum: 0,
        filter: { hpSum: 0, hpWeight: 0, lpSum: 0, lpWeight: 0 },
      });
      entry.gain += mod.gain * w;
      entry.rateSum += mod.playbackRate * w;
      entry.weightSum += w;
      accumulateFilter(entry.filter, mod.filter, w);
    }
  }

  const blendedComponents: Record<string, ComponentModifier> = {};
  for (const [comp, entry] of Object.entries(compAccums)) {
    const compFilter = resolveBlendedFilter(entry.filter);
    blendedComponents[comp] = {
      gain: entry.gain,
      playbackRate: entry.weightSum > 0 ? entry.rateSum / entry.weightSum : 1,
      ...(compFilter ? { filter: compFilter } : {}),
    };
  }

  const effectiveFilter = resolveBlendedFilter(locFilterAcc);
  const nearestLoc = locations[nearestId];
  const effectiveLocation: Location = {
    id: nearestId,
    label: nearestLoc.label,
    landmark: nearestLoc.landmark,
    gain: Number(blendedGain.toFixed(3)),
    ...(effectiveFilter ? { filter: effectiveFilter } : {}),
    components: blendedComponents,
    samples: nearestLoc.samples,
  };

  return {
    spatialGain: Number(spatialGain.toFixed(3)),
    tissueLowpassHz,
    stereoPan,
    valveWeights: roundedWeights,
    nearestValveDistance: Number(nearestDist.toFixed(4)),
    nearestValveId: nearestId,
    effectiveLocation,
  };
}
