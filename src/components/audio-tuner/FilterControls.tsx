import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { FILTER_BOUNDS, useTunerStore } from '../../store';
import { LABEL_CLASS } from './fieldStyles';

interface FilterBandConfig {
  readonly key: 'highpassHz' | 'lowpassHz';
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly defaultHz: number;
  readonly presets: readonly number[];
}

const FILTER_BANDS: readonly FilterBandConfig[] = [
  {
    key: 'highpassHz',
    label: 'Highpass Cutoff',
    min: FILTER_BOUNDS.minHighpassHz,
    max: FILTER_BOUNDS.maxHighpassHz,
    step: 10,
    defaultHz: 80,
    presets: [40, 80, 150, 300, 500],
  },
  {
    key: 'lowpassHz',
    label: 'Lowpass Cutoff',
    min: FILTER_BOUNDS.minLowpassHz,
    max: FILTER_BOUNDS.maxLowpassHz,
    step: 100,
    defaultHz: 1200,
    presets: [500, 800, 1200, 2500, 5000],
  },
];

function formatHz(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toString()} kHz` : `${hz.toString()} Hz`;
}

export function FilterControls() {
  const soundSet = useTunerStore((s) => s.soundSet);
  const selectedEventIndex = useTunerStore((s) => s.selectedEventIndex);
  const setFilter = useTunerStore((s) => s.setFilter);

  const currentEvent = soundSet.events[selectedEventIndex];
  const filter = currentEvent?.filter;

  const isCrossing = (key: 'highpassHz' | 'lowpassHz', hz: number): boolean => {
    if (key === 'highpassHz' && filter?.lowpassHz !== undefined) return hz >= filter.lowpassHz;
    if (key === 'lowpassHz' && filter?.highpassHz !== undefined) return hz <= filter.highpassHz;
    return false;
  };

  const updateBand = (key: 'highpassHz' | 'lowpassHz', value: number | undefined) => {
    if (value !== undefined && isCrossing(key, value)) return;
    setFilter({ [key]: value });
  };

  const getDefaultHz = (band: FilterBandConfig): number => {
    if (band.key === 'highpassHz' && filter?.lowpassHz !== undefined) {
      return Math.min(band.defaultHz, Math.max(band.min, filter.lowpassHz - 10));
    }
    if (band.key === 'lowpassHz' && filter?.highpassHz !== undefined) {
      return Math.max(band.defaultHz, Math.min(band.max, filter.highpassHz + 10));
    }
    return band.defaultHz;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className="text-base font-semibold text-card-foreground">Filter Equalization</h3>
        </CardTitle>
        <CardDescription>
          Biquad filters applied to the active component ({currentEvent?.component ?? 'none'})
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {FILTER_BANDS.map((band) => {
          const value = filter?.[band.key];
          return (
            <div
              key={band.key}
              className="flex flex-col gap-3 rounded-lg border border-border bg-muted/20 p-3.5"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={LABEL_CLASS}>{band.label}</span>
                  <Badge variant={value !== undefined ? 'default' : 'secondary'}>
                    {value !== undefined ? `${value.toString()} Hz` : 'Bypassed'}
                  </Badge>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    updateBand(band.key, value !== undefined ? undefined : getDefaultHz(band));
                  }}
                >
                  {value !== undefined ? 'Disable' : 'Enable'}
                </Button>
              </div>

              {value !== undefined && (
                <div className="flex flex-col gap-3 pt-1">
                  <Slider
                    min={band.min}
                    max={band.max}
                    step={band.step}
                    value={[value]}
                    onValueChange={(vals) => {
                      const v = vals[0];
                      if (v !== undefined) updateBand(band.key, v);
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {band.presets.map((hz) => (
                      <Button
                        key={hz}
                        type="button"
                        variant={value === hz ? 'default' : 'outline'}
                        size="xs"
                        disabled={isCrossing(band.key, hz)}
                        onClick={() => {
                          updateBand(band.key, hz);
                        }}
                      >
                        {formatHz(hz)}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
