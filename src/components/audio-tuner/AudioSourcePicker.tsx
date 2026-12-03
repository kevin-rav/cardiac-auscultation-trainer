import type { ChangeEvent } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import {
  MANIFEST_SAMPLES,
  RHYTHM_PRESETS,
  useTunerStore,
  type LocationMode,
  type Rhythm,
} from '../../store';
import { FIELD_CLASS, LABEL_CLASS } from './fieldStyles';

const BPM_PRESETS = [60, 72, 90, 120] as const;

export function AudioSourcePicker() {
  const soundSet = useTunerStore((s) => s.soundSet);
  const presets = useTunerStore((s) => s.presets);
  const loadPreset = useTunerStore((s) => s.loadPreset);
  const signalSource = useTunerStore((s) => s.signalSource);
  const customFileName = useTunerStore((s) => s.customFileName);
  const audioError = useTunerStore((s) => s.audioError);
  const isPlaying = useTunerStore((s) => s.isPlaying);
  const loop = useTunerStore((s) => s.loop);
  const bpm = useTunerStore((s) => s.bpm);
  const volume = useTunerStore((s) => s.volume);
  const rhythm = useTunerStore((s) => s.rhythm);
  const locationMode = useTunerStore((s) => s.locationMode);
  const playbackMode = useTunerStore((s) => s.playbackMode);
  const setPlaybackMode = useTunerStore((s) => s.setPlaybackMode);
  const setSignalSource = useTunerStore((s) => s.setSignalSource);
  const setLoop = useTunerStore((s) => s.setLoop);
  const setBpm = useTunerStore((s) => s.setBpm);
  const setVolume = useTunerStore((s) => s.setVolume);
  const setRhythm = useTunerStore((s) => s.setRhythm);
  const setLocationMode = useTunerStore((s) => s.setLocationMode);
  const togglePlay = useTunerStore((s) => s.togglePlay);
  const loadCustomAudio = useTunerStore((s) => s.loadCustomAudio);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void file
      .arrayBuffer()
      .then((buf) => loadCustomAudio(file.name, buf))
      .catch((err: unknown) => {
        console.warn('Failed to read audio file:', err);
      });
  };

  const handleRhythmPresetChange = (id: string) => {
    const next = RHYTHM_PRESETS.find((r) => r.id === id);
    if (next) setRhythm(next);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle>
            <h3 className="text-base font-semibold text-card-foreground">
              Audio Source &amp; Playback
            </h3>
          </CardTitle>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant={isPlaying ? 'destructive' : 'default'}
              onClick={togglePlay}
              data-testid="play-btn"
              disabled={playbackMode === 'isolated' && signalSource === 'custom' && !customFileName}
            >
              {isPlaying
                ? '■ Stop'
                : playbackMode === 'full-cycle'
                  ? '▶ Play Cardiac Cycle'
                  : '▶ Play Preview'}
            </Button>

            <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={loop}
                onChange={(e) => {
                  setLoop(e.target.checked);
                }}
                className="size-4 rounded accent-primary"
                data-testid="loop-checkbox"
              />
              Loop
            </label>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {audioError && (
          <p className="text-xs text-destructive" role="alert" data-testid="audio-error">
            {audioError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="preset-sound-set-select" className={LABEL_CLASS}>
              Sound Set Preset
            </label>
            <select
              id="preset-sound-set-select"
              className={FIELD_CLASS}
              value={soundSet.id}
              onChange={(e) => {
                loadPreset(e.target.value);
              }}
              data-testid="preset-sound-set-select"
            >
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="rhythm-select" className={LABEL_CLASS}>
              Rhythm
            </label>
            <select
              id="rhythm-select"
              className={FIELD_CLASS}
              value={rhythm.id}
              onChange={(e) => {
                handleRhythmPresetChange(e.target.value);
              }}
              data-testid="rhythm-select"
            >
              {RHYTHM_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="location-mode-select" className={LABEL_CLASS}>
              Auscultation Site
            </label>
            <select
              id="location-mode-select"
              className={FIELD_CLASS}
              value={locationMode}
              onChange={(e) => {
                setLocationMode(e.target.value as LocationMode);
              }}
              data-testid="location-mode-select"
            >
              <option value="none">Flat (Unfiltered)</option>
              <option value="spatial">3D Spatial Model</option>
              <option value="aortic">Aortic Area</option>
              <option value="pulmonic">Pulmonic Area</option>
              <option value="tricuspid">Tricuspid Area</option>
              <option value="mitral">Mitral Area (Apex)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL_CLASS}>Playback Mode</span>
            <div className="grid grid-cols-2 gap-1.5">
              <Button
                type="button"
                variant={playbackMode === 'full-cycle' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setPlaybackMode('full-cycle');
                }}
                data-testid="mode-full-cycle"
              >
                Full Cycle
              </Button>
              <Button
                type="button"
                variant={playbackMode === 'isolated' ? 'default' : 'outline'}
                size="sm"
                onClick={() => {
                  setPlaybackMode('isolated');
                }}
                data-testid="mode-isolated"
              >
                Isolated
              </Button>
            </div>
          </div>
        </div>

        {/* Contextual Rhythm Parameters */}
        {rhythm.type !== 'regular' && (
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-2">
            {rhythm.type === 'irregular' && (
              <>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className={LABEL_CLASS}>RR Variability</span>
                    <Badge variant="secondary" className="font-mono text-xs">
                      {Math.round(rhythm.variability * 100)}%
                    </Badge>
                  </div>
                  <Slider
                    min={0}
                    max={0.6}
                    step={0.05}
                    value={[rhythm.variability]}
                    onValueChange={(vals) => {
                      const val = vals[0];
                      if (val !== undefined) setRhythm({ ...rhythm, variability: val });
                    }}
                    aria-label="Rhythm variability"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={rhythm.atrialKick}
                    onChange={(e) => {
                      setRhythm({ ...rhythm, atrialKick: e.target.checked });
                    }}
                    className="size-4 rounded accent-primary"
                  />
                  Effective Atrial Kick (enables S4)
                </label>
              </>
            )}

            {rhythm.type === 'blocked' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="conduct-every-input" className={LABEL_CLASS}>
                  Drop Every Nth Beat
                </label>
                <input
                  id="conduct-every-input"
                  type="number"
                  min={2}
                  max={8}
                  className={FIELD_CLASS}
                  value={rhythm.conductEvery}
                  onChange={(e) => {
                    const val = Math.max(2, Math.round(Number(e.target.value) || 2));
                    setRhythm({ ...rhythm, conductEvery: val });
                  }}
                />
              </div>
            )}

            {rhythm.type === 'ramp' && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ramp-to-bpm-input" className={LABEL_CLASS}>
                    Target BPM
                  </label>
                  <input
                    id="ramp-to-bpm-input"
                    type="number"
                    min={30}
                    max={220}
                    className={FIELD_CLASS}
                    value={rhythm.toBpm}
                    onChange={(e) => {
                      const val = Math.max(
                        30,
                        Math.min(220, Math.round(Number(e.target.value) || 72)),
                      );
                      setRhythm({ ...rhythm, toBpm: val } satisfies Rhythm);
                    }}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ramp-seconds-input" className={LABEL_CLASS}>
                    Ramp Duration (s)
                  </label>
                  <input
                    id="ramp-seconds-input"
                    type="number"
                    min={1}
                    max={60}
                    className={FIELD_CLASS}
                    value={rhythm.seconds}
                    onChange={(e) => {
                      const val = Math.max(1, Math.round(Number(e.target.value) || 1));
                      setRhythm({ ...rhythm, seconds: val });
                    }}
                  />
                </div>
              </>
            )}
          </div>
        )}

        {/* Isolated Sample Override */}
        {playbackMode === 'isolated' && (
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-border bg-muted/20 p-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="audio-source-select" className={LABEL_CLASS}>
                Audio Sample Source
              </label>
              <select
                id="audio-source-select"
                className={FIELD_CLASS}
                value={signalSource}
                onChange={(e) => {
                  setSignalSource(e.target.value);
                }}
              >
                <option value="event-sample">Selected Event Sample (Auto)</option>
                {MANIFEST_SAMPLES.map((sample) => (
                  <option key={sample.id} value={sample.id}>
                    {sample.id} ({sample.url.replace('/sounds/', '')})
                  </option>
                ))}
                <option value="custom">Custom Audio File (.wav / .mp3)</option>
              </select>
            </div>

            {signalSource === 'custom' && (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="audio-file-input" className={LABEL_CLASS}>
                  Upload Audio Sample
                </label>
                <input
                  id="audio-file-input"
                  type="file"
                  accept="audio/wav, audio/mpeg, audio/mp3, audio/ogg"
                  onChange={handleFileUpload}
                  className="cursor-pointer text-xs text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
                />
                {customFileName && (
                  <p className="text-xs text-muted-foreground">
                    Loaded: <span className="font-semibold text-foreground">{customFileName}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Heart Rate & Master Volume */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 p-3">
            <div className="flex items-center justify-between">
              <label htmlFor="bpm-slider" className={LABEL_CLASS}>
                Heart Rate / BPM:
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">
                  ({(60 / bpm).toFixed(2)}s cycle)
                </span>
                <Badge variant="secondary" className="font-mono text-xs">
                  {bpm} BPM
                </Badge>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Slider
                id="bpm-slider"
                min={30}
                max={220}
                step={1}
                value={[bpm]}
                onValueChange={(vals) => {
                  const val = vals[0];
                  if (val !== undefined) setBpm(val);
                }}
                aria-label="Heart rate in beats per minute"
                className="flex-1"
              />
              <input
                type="number"
                min={30}
                max={220}
                value={bpm}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) setBpm(val);
                }}
                className="flex h-8 w-16 rounded-md border border-input bg-background px-2 py-1 text-center font-mono text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Numeric BPM input"
                data-testid="bpm-input"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Presets:</span>
              {BPM_PRESETS.map((presetBpm) => (
                <Button
                  key={presetBpm}
                  type="button"
                  variant={bpm === presetBpm ? 'secondary' : 'ghost'}
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    setBpm(presetBpm);
                  }}
                >
                  {presetBpm}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-muted/20 p-3">
            <div className="flex items-center justify-between">
              <label htmlFor="master-volume-slider" className={LABEL_CLASS}>
                Master Volume
              </label>
              <Badge variant="secondary" className="font-mono text-xs">
                {Math.round(volume * 100)}%
              </Badge>
            </div>
            <Slider
              id="master-volume-slider"
              min={0}
              max={2}
              step={0.05}
              value={[volume]}
              onValueChange={(vals) => {
                const val = vals[0];
                if (val !== undefined) setVolume(val);
              }}
              aria-label="Master output volume"
              data-testid="master-volume-slider"
            />
            <span className="text-[11px] text-muted-foreground">
              {playbackMode === 'full-cycle'
                ? 'Full cycle schedules S1, S2, murmurs, and gallops using Weissler systole timing.'
                : 'Isolated mode plays only the selected event for focused filtering.'}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
