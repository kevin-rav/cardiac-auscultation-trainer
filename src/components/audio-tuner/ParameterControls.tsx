import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  COMPONENT_OPTIONS,
  MANIFEST_SAMPLES,
  MURMUR_SHAPES,
  useTunerStore,
  type Component,
  type MurmurShape,
} from '../../store';
import { FIELD_CLASS, LABEL_CLASS } from './fieldStyles';
import { PositionControl } from './PositionControl';

export function ParameterControls() {
  const soundSet = useTunerStore((s) => s.soundSet);
  const selectedEventIndex = useTunerStore((s) => s.selectedEventIndex);
  const validationError = useTunerStore((s) => s.validationError);
  const selectEvent = useTunerStore((s) => s.selectEvent);
  const updateEvent = useTunerStore((s) => s.updateEvent);
  const addEvent = useTunerStore((s) => s.addEvent);
  const removeEvent = useTunerStore((s) => s.removeEvent);
  const setGain = useTunerStore((s) => s.setGain);
  const setPlaybackRate = useTunerStore((s) => s.setPlaybackRate);

  const currentEvent = soundSet.events[selectedEventIndex];
  if (!currentEvent) return null;

  const gainDb = currentEvent.gain > 0 ? (20 * Math.log10(currentEvent.gain)).toFixed(1) : '-∞';
  const knownSampleIds = new Set(MANIFEST_SAMPLES.map((s) => s.id));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>
            <h3 className="text-base font-semibold text-card-foreground">Sound Set Events</h3>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                addEvent('transient');
              }}
            >
              + Add Transient
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                addEvent('murmur');
              }}
            >
              + Add Murmur
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <Tabs
          value={selectedEventIndex.toString()}
          onValueChange={(val) => {
            selectEvent(Number(val));
          }}
        >
          <TabsList className="h-auto flex-wrap justify-start gap-1 bg-muted p-1">
            {soundSet.events.map((ev, idx) => (
              <TabsTrigger
                key={`${ev.component}-${idx.toString()}`}
                value={idx.toString()}
                className="gap-1.5"
              >
                <Badge variant="secondary" className="px-1 py-0 text-[10px] font-semibold">
                  {ev.kind === 'transient' ? 'T' : 'M'}
                </Badge>
                <span>{ev.component}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {validationError && (
          <div
            className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs text-destructive"
            role="alert"
          >
            {validationError}
          </div>
        )}

        <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/20 p-4">
          <div className="flex items-center justify-between">
            <Badge variant="outline" className="font-semibold">
              {currentEvent.kind.toUpperCase()}
            </Badge>
            {soundSet.events.length > 1 && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  removeEvent(selectedEventIndex);
                }}
              >
                Delete Event
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="comp-select" className={LABEL_CLASS}>
                Component Role
              </label>
              <select
                id="comp-select"
                className={FIELD_CLASS}
                value={currentEvent.component}
                onChange={(e) => {
                  updateEvent(selectedEventIndex, {
                    ...currentEvent,
                    component: e.target.value as Component,
                  });
                }}
              >
                {COMPONENT_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="sample-select" className={LABEL_CLASS}>
                Sample ID
              </label>
              <select
                id="sample-select"
                className={FIELD_CLASS}
                value={currentEvent.sample}
                onChange={(e) => {
                  updateEvent(selectedEventIndex, {
                    ...currentEvent,
                    sample: e.target.value,
                  });
                }}
                data-testid="event-sample-select"
              >
                {!knownSampleIds.has(currentEvent.sample) && (
                  <option value={currentEvent.sample}>
                    {currentEvent.sample} (custom/unlisted)
                  </option>
                )}
                {MANIFEST_SAMPLES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} ({s.kind})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Timing / Landmark Positions */}
          {currentEvent.kind === 'transient' ? (
            <PositionControl
              label="Event Position (at)"
              value={currentEvent.at}
              onChange={(at) => {
                updateEvent(selectedEventIndex, { ...currentEvent, at });
              }}
              testIdPrefix="pos-at"
            />
          ) : (
            <div className="flex flex-col gap-3">
              <PositionControl
                label="Murmur Start (from)"
                value={currentEvent.from}
                onChange={(from) => {
                  updateEvent(selectedEventIndex, { ...currentEvent, from });
                }}
                testIdPrefix="pos-from"
              />
              <PositionControl
                label="Murmur End (to)"
                value={currentEvent.to}
                onChange={(to) => {
                  updateEvent(selectedEventIndex, { ...currentEvent, to });
                }}
                testIdPrefix="pos-to"
              />
            </div>
          )}

          {/* Gain Control */}
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center justify-between">
              <label htmlFor="gain-slider" className={LABEL_CLASS}>
                Gain Multiplier
              </label>
              <Badge variant="secondary">
                {currentEvent.gain.toFixed(2)}x ({gainDb} dB)
              </Badge>
            </div>
            <Slider
              id="gain-slider"
              min={0}
              max={4}
              step={0.05}
              value={[currentEvent.gain]}
              onValueChange={(vals) => {
                const val = vals[0];
                if (val !== undefined) setGain(val);
              }}
            />
          </div>

          {/* Transient-specific controls */}
          {currentEvent.kind === 'transient' && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between">
                <label htmlFor="rate-slider" className={LABEL_CLASS}>
                  Playback Rate / Pitch
                </label>
                <Badge variant="secondary">{currentEvent.playbackRate.toFixed(2)}x</Badge>
              </div>
              <Slider
                id="rate-slider"
                min={0.5}
                max={2.0}
                step={0.05}
                value={[currentEvent.playbackRate]}
                onValueChange={(vals) => {
                  const val = vals[0];
                  if (val !== undefined) setPlaybackRate(val);
                }}
              />
            </div>
          )}

          {/* Murmur-specific controls */}
          {currentEvent.kind === 'murmur' && (
            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="shape-select" className={LABEL_CLASS}>
                  Murmur Envelope Shape
                </label>
                <select
                  id="shape-select"
                  className={FIELD_CLASS}
                  value={currentEvent.shape}
                  onChange={(e) => {
                    updateEvent(selectedEventIndex, {
                      ...currentEvent,
                      shape: e.target.value as MurmurShape,
                    });
                  }}
                >
                  {MURMUR_SHAPES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="edge-input" className={LABEL_CLASS}>
                  Edge Smoothing (ms)
                </label>
                <input
                  id="edge-input"
                  type="number"
                  min={0}
                  max={100}
                  className={FIELD_CLASS}
                  value={currentEvent.edgeMs}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    if (Number.isNaN(num)) return;
                    updateEvent(selectedEventIndex, {
                      ...currentEvent,
                      edgeMs: Math.max(0, Math.min(100, num)),
                    });
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
