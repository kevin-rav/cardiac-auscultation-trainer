import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import {
  SPATIAL_LOCATIONS,
  useSpatialStore,
  type LocationId,
  type Vector3Tuple,
} from '../../store';
import { LABEL_CLASS } from './fieldStyles';
import { SchemaJsonCard } from './SchemaJsonCard';

const VALVE_IDS: readonly LocationId[] = ['aortic', 'pulmonic', 'tricuspid', 'mitral'];

interface SliderDef {
  key:
    | 'sigma'
    | 'falloffHalfDist'
    | 'maxFilterHz'
    | 'minFilterHz'
    | 'filterRollOffDist'
    | 'stereoPanScale';
  label: string;
  badge: (val: number) => string;
  description: string;
  min: number;
  max: number;
  step: number;
  testId: string;
}

const ACOUSTIC_SLIDERS: readonly SliderDef[] = [
  {
    key: 'sigma',
    label: 'Radiation Sigma (Spread)',
    badge: (v) => `${v.toFixed(2)} units`,
    description: 'Gaussian radiation radius around valve landmarks.',
    min: 0.04,
    max: 0.6,
    step: 0.01,
    testId: 'slider-sigma',
  },
  {
    key: 'falloffHalfDist',
    label: 'Falloff Half Distance',
    badge: (v) => `${v.toFixed(2)}m`,
    description: 'Distance where auscultation volume attenuates by 50%.',
    min: 0.1,
    max: 1.0,
    step: 0.05,
    testId: 'slider-falloff',
  },
  {
    key: 'maxFilterHz',
    label: 'Max Lowpass Frequency (Clear)',
    badge: (v) => `${String(Math.round(v))} Hz`,
    description: 'Frequency cutoff directly over valve center.',
    min: 1500,
    max: 8000,
    step: 100,
    testId: 'slider-maxfilter',
  },
  {
    key: 'minFilterHz',
    label: 'Min Lowpass Frequency (Muffled)',
    badge: (v) => `${String(Math.round(v))} Hz`,
    description: 'Acoustic absorption cutoff far from valve sites.',
    min: 100,
    max: 1000,
    step: 20,
    testId: 'slider-minfilter',
  },
  {
    key: 'filterRollOffDist',
    label: 'Tissue Filter Roll-Off Distance',
    badge: (v) => `${v.toFixed(2)}m`,
    description: 'Rate of high-frequency absorption across chest tissue.',
    min: 0.1,
    max: 0.8,
    step: 0.05,
    testId: 'slider-rolloff',
  },
  {
    key: 'stereoPanScale',
    label: 'Stereo Panning Intensity',
    badge: (v) => `${String(Math.round(v * 100))}%`,
    description: 'Subtle left/right panning based on horizontal placement.',
    min: 0.0,
    max: 1.5,
    step: 0.05,
    testId: 'slider-pan',
  },
];

const POSITION_AXES: readonly {
  index: 0 | 1 | 2;
  label: string;
  min: number;
  max: number;
  testId: string;
}[] = [
  { index: 0, label: 'X (Left/Right)', min: -0.6, max: 0.6, testId: 'pos-x-slider' },
  { index: 1, label: 'Y (Vertical)', min: 0.7, max: 1.8, testId: 'pos-y-slider' },
  { index: 2, label: 'Z (Depth)', min: 0.0, max: 0.5, testId: 'pos-z-slider' },
];

function formatPanLabel(pan: number): string {
  if (Math.abs(pan) < 0.005) return '0 (Center)';
  return pan < 0 ? `${String(pan)} (L)` : `+${String(pan)} (R)`;
}

export function SpatialTunerPanel() {
  const config = useSpatialStore((s) => s.config);
  const stethoscopePosition = useSpatialStore((s) => s.stethoscopePosition);
  const spatialResult = useSpatialStore((s) => s.spatialResult);
  const selectedLandmarkId = useSpatialStore((s) => s.selectedLandmarkId);
  const validationError = useSpatialStore((s) => s.validationError);

  const setAcousticParam = useSpatialStore((s) => s.setAcousticParam);
  const setStethoscopePosition = useSpatialStore((s) => s.setStethoscopePosition);
  const selectAuditionValve = useSpatialStore((s) => s.selectAuditionValve);
  const resetToDefaults = useSpatialStore((s) => s.resetToDefaults);
  const exportJson = useSpatialStore((s) => s.exportJson);
  const importJson = useSpatialStore((s) => s.importJson);

  const updateAxis = (axis: 0 | 1 | 2, val: number) => {
    const next: Vector3Tuple = [
      axis === 0 ? val : stethoscopePosition[0],
      axis === 1 ? val : stethoscopePosition[1],
      axis === 2 ? val : stethoscopePosition[2],
    ];
    setStethoscopePosition(next);
  };

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 className="text-lg font-semibold text-card-foreground">Valve Landmark Audition</h2>
          </CardTitle>
          <CardDescription>
            Snap to clinical landmarks or move the 3D stethoscope probe across the chest wall.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {VALVE_IDS.map((id) => {
              const loc = SPATIAL_LOCATIONS[id];
              const isSelected = selectedLandmarkId === id;
              return (
                <Button
                  key={id}
                  type="button"
                  variant={isSelected ? 'default' : 'outline'}
                  className="flex h-auto flex-col items-start gap-1 p-3 text-left"
                  onClick={() => {
                    selectAuditionValve(id);
                  }}
                  data-testid={`audition-valve-${id}`}
                >
                  <span className="text-sm font-semibold">{loc.label}</span>
                  <span className="text-xs opacity-80">{loc.landmark}</span>
                </Button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-3">
            {POSITION_AXES.map((axis) => {
              const val = stethoscopePosition[axis.index];
              return (
                <div key={axis.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className={LABEL_CLASS}>{axis.label}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {val.toFixed(3)}
                    </span>
                  </div>
                  <Slider
                    min={axis.min}
                    max={axis.max}
                    step={0.01}
                    value={[val]}
                    onValueChange={(vals) => {
                      const v = vals[0];
                      if (v !== undefined) updateAxis(axis.index, v);
                    }}
                    aria-label={`Stethoscope ${axis.label}`}
                    data-testid={axis.testId}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              <h3 className="text-base font-semibold text-card-foreground">
                Acoustic Propagation Parameters
              </h3>
            </CardTitle>
            <CardDescription>
              Configure chest wall absorption, attenuation curves, and Gaussian spatial radiation.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {ACOUSTIC_SLIDERS.map((slider) => {
              const val = config.acoustics[slider.key];
              return (
                <div
                  key={slider.key}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className={LABEL_CLASS}>{slider.label}</span>
                    <Badge variant="default">{slider.badge(val)}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{slider.description}</p>
                  <Slider
                    value={[val]}
                    min={slider.min}
                    max={slider.max}
                    step={slider.step}
                    onValueChange={(vals) => {
                      const v = vals[0];
                      if (v !== undefined) setAcousticParam(slider.key, v);
                    }}
                    className="py-1"
                    data-testid={slider.testId}
                  />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <h3 className="text-base font-semibold text-card-foreground">
                  Live Auscultation Telemetry
                </h3>
              </CardTitle>
              <CardDescription>
                Real-time acoustic properties computed from current stethoscope position.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-border bg-muted/20 p-3">
                  <span className="text-xs font-semibold text-muted-foreground">Nearest Valve</span>
                  <div className="mt-0.5 text-sm font-bold capitalize">
                    {spatialResult.nearestValveId}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Distance: {spatialResult.nearestValveDistance} units
                  </div>
                </div>
                <div className="rounded-lg border border-border bg-muted/20 p-3">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Spatial Gain &amp; Pan
                  </span>
                  <div className="mt-0.5 text-sm font-bold">
                    {Math.round(spatialResult.spatialGain * 100)}%
                  </div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Pan: {formatPanLabel(spatialResult.stereoPan)}
                  </div>
                </div>
              </div>

              <div>
                <span className={LABEL_CLASS}>Tissue Absorption Cutoff</span>
                <div className="mt-1 font-mono text-sm font-bold text-primary">
                  {spatialResult.tissueLowpassHz.toLocaleString()} Hz
                </div>
              </div>

              <div>
                <span className={LABEL_CLASS}>Proximity Weight Distribution</span>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {VALVE_IDS.map((id) => (
                    <div key={id} className="rounded border border-border bg-muted/30 p-2">
                      <span className="capitalize text-muted-foreground">{id}: </span>
                      <span className="font-mono font-semibold">
                        {Math.round(spatialResult.valveWeights[id] * 100)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <SchemaJsonCard
            title="Spatial Schema & Configuration"
            description="Export and import schema configurations for curriculum distribution."
            fileName="spatial.json"
            json={exportJson()}
            validationError={validationError}
            onImport={importJson}
            onReset={resetToDefaults}
            importPlaceholder="Paste valid SpatialConfig JSON here..."
            previewLabel="Active Schema JSON"
            copyLabel="Copy Spatial Schema"
            downloadLabel="Download spatial.json"
            testIds={{
              error: 'spatial-validation-error',
              copy: 'copy-spatial-schema-btn',
              download: 'download-spatial-json-btn',
              toggleImport: 'toggle-import-spatial-btn',
              textarea: 'import-spatial-textarea',
              applyImport: 'apply-import-spatial-btn',
              reset: 'reset-spatial-defaults-btn',
            }}
          />
        </div>
      </div>
    </div>
  );
}
