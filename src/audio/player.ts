import { createBeatGenerator, type Beat, type BeatGenerator } from '../engine/beats';
import { resolveSoundSet } from '../engine/resolve';
import {
  MIN_FILTER_HIGHPASS_HZ,
  MAX_FILTER_LOWPASS_HZ,
  type Location,
  type Manifest,
  type Rhythm,
  type SoundSet,
} from '../engine/schema';
import { scheduleEvents, type ScheduledEvent } from '../engine/scheduler';
import { getAudioContext, resumeAudioContext } from './context';
import { AudioGraph, type SpatialParameters } from './graph';
import { SampleLoader } from './loader';

interface ActiveVoice {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  readonly highpass?: BiquadFilterNode | undefined;
  readonly lowpass?: BiquadFilterNode | undefined;
}

export class CardiacAudioPlayer {
  private audioContext: AudioContext | null = null;
  private audioGraph: AudioGraph | null = null;
  private sampleLoader: SampleLoader | null = null;

  private isPlaying = false;
  private loop = true;
  private onEnded?: (() => void) | undefined;
  private soundSet: SoundSet;
  private location: Location | undefined;
  private manifest: Manifest | undefined;
  private rhythm: Rhythm = { type: 'regular', id: 'sinus', label: 'Normal Sinus Rhythm' };
  private bpm = 72;
  private volume = 1;

  private beatGenerator: BeatGenerator | null = null;
  private beatBuffer: Beat[] = [];
  private activeVoices = new Set<ActiveVoice>();
  private lookaheadIntervalId: ReturnType<typeof setInterval> | null = null;
  private nextScheduleTimeSec = 0;
  private scheduledBeatCount = 0;

  public constructor(
    initialSoundSet: SoundSet,
    initialLocation?: Location,
    initialManifest?: Manifest,
    ctx?: AudioContext,
  ) {
    this.soundSet = initialSoundSet;
    this.location = initialLocation;
    this.manifest = initialManifest;
    if (ctx) {
      this.initAudioNodes(ctx);
    }
  }

  private initAudioNodes(ctx: AudioContext): {
    ctx: AudioContext;
    graph: AudioGraph;
    loader: SampleLoader;
  } {
    const graph = new AudioGraph(ctx);
    const loader = new SampleLoader(ctx);
    graph.setVolume(this.volume);
    this.audioContext = ctx;
    this.audioGraph = graph;
    this.sampleLoader = loader;
    return { ctx, graph, loader };
  }

  private ensureAudioNodes(): {
    ctx: AudioContext;
    graph: AudioGraph;
    loader: SampleLoader;
  } {
    if (this.audioContext && this.audioGraph && this.sampleLoader) {
      return { ctx: this.audioContext, graph: this.audioGraph, loader: this.sampleLoader };
    }
    return this.initAudioNodes(getAudioContext());
  }

  public getOrCreateContext(): AudioContext {
    return this.ensureAudioNodes().ctx;
  }

  public getSampleLoader(): SampleLoader {
    return this.ensureAudioNodes().loader;
  }

  public getAudioGraph(): AudioGraph {
    return this.ensureAudioNodes().graph;
  }

  public setSoundSet(soundSet: SoundSet): void {
    this.soundSet = soundSet;
  }

  public setLocation(location?: Location): void {
    this.location = location;
  }

  public setSpatialParameters(params: SpatialParameters): void {
    this.audioGraph?.setSpatialParameters(params);
  }

  public setManifest(manifest: Manifest): void {
    this.manifest = manifest;
  }

  private resetBeatGeneratorFromTail(): void {
    if (!this.isPlaying) return;
    const lastBeat = this.beatBuffer[this.beatBuffer.length - 1];
    const startSec = lastBeat ? lastBeat.start + lastBeat.rr / 1000 : this.nextScheduleTimeSec;
    this.beatGenerator = createBeatGenerator(this.rhythm, this.bpm, startSec);
  }

  public setBpm(bpm: number): void {
    this.bpm = Math.max(30, Math.min(220, bpm));
    this.resetBeatGeneratorFromTail();
  }

  public getBpm(): number {
    return this.bpm;
  }

  public setRhythm(rhythm: Rhythm): void {
    this.rhythm = rhythm;
    this.resetBeatGeneratorFromTail();
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(2, volume));
    this.audioGraph?.setVolume(this.volume);
  }

  public getVolume(): number {
    return this.volume;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public setLoop(loop: boolean): void {
    this.loop = loop;
  }

  public getLoop(): boolean {
    return this.loop;
  }

  public setOnEnded(callback?: () => void): void {
    this.onEnded = callback;
  }

  public async loadAudioData(id: string, arrayBuffer: ArrayBuffer): Promise<AudioBuffer> {
    const { ctx, loader } = this.ensureAudioNodes();
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    loader.setBuffer(id, decoded);
    return decoded;
  }

  public async play(): Promise<void> {
    const ctx = this.getOrCreateContext();
    await resumeAudioContext(ctx);

    if (this.isPlaying) return;

    this.isPlaying = true;
    this.scheduledBeatCount = 0;
    this.nextScheduleTimeSec = ctx.currentTime;
    this.beatGenerator = createBeatGenerator(this.rhythm, this.bpm, this.nextScheduleTimeSec);
    this.beatBuffer = [];

    // Schedule initial upcoming window immediately
    this.tickScheduler();

    // Start dual-clock timer (25 ms interval looking 100 ms ahead)
    this.lookaheadIntervalId = setInterval(() => {
      this.tickScheduler();
    }, 25);
  }

  public stop(): void {
    if (this.lookaheadIntervalId) {
      clearInterval(this.lookaheadIntervalId);
      this.lookaheadIntervalId = null;
    }

    this.stopAllVoices();
    this.isPlaying = false;
    this.beatGenerator = null;
    this.beatBuffer = [];
    this.scheduledBeatCount = 0;
  }

  private stopAllVoices(): void {
    if (!this.audioContext || this.activeVoices.size === 0) return;
    const now = this.audioContext.currentTime;

    for (const voice of this.activeVoices) {
      try {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
        // Clean anti-click fade out over 10 ms
        voice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.01);
        voice.source.stop(now + 0.015);
      } catch {
        // Voice might already be stopped
      }
    }
    this.activeVoices.clear();
  }

  private tickScheduler(): void {
    if (!this.audioContext || !this.audioGraph || !this.beatGenerator) return;

    const ctx = this.audioContext;
    const lookaheadSec = 0.1; // 100 ms lookahead window
    let windowEndSec = ctx.currentTime + lookaheadSec;

    // Guard against backgrounding / main-thread lag scheduling expired past events
    if (this.nextScheduleTimeSec < ctx.currentTime) {
      this.nextScheduleTimeSec = ctx.currentTime;
    }

    // Pull beats from generator until we reach windowEndSec
    let lastBeat = this.beatBuffer[this.beatBuffer.length - 1];
    while (!lastBeat || lastBeat.start < windowEndSec) {
      if (!this.loop && this.scheduledBeatCount >= 1) {
        break;
      }
      const nextBeat = this.beatGenerator.next().value;
      if (!nextBeat) break;
      this.beatBuffer.push(nextBeat);
      this.scheduledBeatCount++;
      lastBeat = nextBeat;
    }

    // When playing a single non-looped cycle, schedule the full beat upfront so
    // S1 ending before S2 enters lookahead cannot trigger a premature stop.
    if (!this.loop && lastBeat) {
      windowEndSec = Math.max(windowEndSec, lastBeat.start + lastBeat.rr / 1000 + 0.001);
    }

    // Resolve sound events for current soundSet and location
    const resolvedEvents = resolveSoundSet(this.soundSet, this.location, this.manifest);

    // Schedule events in [nextScheduleTimeSec, windowEndSec)
    const scheduled = scheduleEvents(
      this.beatBuffer,
      resolvedEvents,
      this.nextScheduleTimeSec,
      windowEndSec,
    );

    for (const event of scheduled) {
      this.triggerVoice(event);
    }

    this.nextScheduleTimeSec = windowEndSec;

    // Prune beats that have already elapsed past current time
    this.beatBuffer = this.beatBuffer.filter(
      (beat) => beat.start + beat.rr / 1000 >= ctx.currentTime,
    );
  }

  private triggerVoice(event: ScheduledEvent): void {
    if (!this.audioContext || !this.audioGraph || !this.sampleLoader) return;
    const ctx = this.audioContext;

    const buffer = this.sampleLoader.getBuffer(event.sampleId);
    if (!buffer) {
      return;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = event.playbackRate;

    const voiceGain = ctx.createGain();
    let currentOutNode: AudioNode = source;

    let highpass: BiquadFilterNode | undefined;
    let lowpass: BiquadFilterNode | undefined;

    if (
      event.filter?.highpassHz !== undefined &&
      event.filter.highpassHz > MIN_FILTER_HIGHPASS_HZ
    ) {
      highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = event.filter.highpassHz;
      currentOutNode.connect(highpass);
      currentOutNode = highpass;
    }

    if (event.filter?.lowpassHz !== undefined && event.filter.lowpassHz < MAX_FILTER_LOWPASS_HZ) {
      lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.value = event.filter.lowpassHz;
      currentOutNode.connect(lowpass);
      currentOutNode = lowpass;
    }

    currentOutNode.connect(voiceGain);
    voiceGain.connect(this.audioGraph.masterGainNode);

    if (event.envelope) {
      // Sustained murmur voice shaped by curve (pre-scaled by event.gain)
      source.loop = true;
      const durationSec = event.envelope.durationMs / 1000;
      voiceGain.gain.setValueCurveAtTime(event.envelope.curve, event.time, durationSec);

      source.start(event.time);
      source.stop(event.time + durationSec + 0.02);
    } else {
      // One-shot transient sound event
      source.loop = false;
      voiceGain.gain.setValueAtTime(event.gain, event.time);
      source.start(event.time);
    }

    const voice: ActiveVoice = { source, gain: voiceGain, highpass, lowpass };
    this.activeVoices.add(voice);

    source.onended = () => {
      this.activeVoices.delete(voice);
      try {
        source.disconnect();
        voiceGain.disconnect();
        highpass?.disconnect();
        lowpass?.disconnect();
      } catch {
        // Already disconnected
      }
      if (!this.loop && this.scheduledBeatCount >= 1 && this.activeVoices.size === 0) {
        this.stop();
        this.onEnded?.();
      }
    };
  }

  public dispose(): void {
    this.stop();
    if (this.audioGraph) {
      this.audioGraph.dispose();
      this.audioGraph = null;
    }
    this.sampleLoader = null;
    this.audioContext = null;
  }
}
