import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { TORSO_SOUND_SETS, useThemeStore, useTorsoAudioStore } from '@/store';
import { useIsDark } from '../theme';
import { DEFAULT_MODEL_URL, Torso3DViewer } from '../../../test-3d/test-3d';
import type {
  AuscultationPointDefinition,
  AuscultationPointId,
  PinDropData,
} from '../../../test-3d/types';

const AUSCULTATION_CONTROLS: readonly {
  id: AuscultationPointId;
  label: string;
  title: string;
  buttonTitle: string;
  ariaLabel: string;
  color: string;
  dotClass: string;
}[] = [
  {
    id: 'aortic',
    label: 'Aortic',
    title: 'Select Aortic Area',
    buttonTitle: 'Aortic Point: 2nd ICS, Right Sternal Border',
    ariaLabel: 'Select Aortic Auscultation Area',
    color: '#ef4444',
    dotClass: 'bg-red-500',
  },
  {
    id: 'pulmonic',
    label: 'Pulmonic',
    title: 'Select Pulmonic Area',
    buttonTitle: 'Pulmonic Point: 2nd ICS, Left Sternal Border',
    ariaLabel: 'Select Pulmonic Auscultation Area',
    color: '#3b82f6',
    dotClass: 'bg-blue-500',
  },
  {
    id: 'tricuspid',
    label: 'Tricuspid',
    title: 'Select Tricuspid Area',
    buttonTitle: 'Tricuspid Point: 4th-5th ICS, Left Lower Sternal Border',
    ariaLabel: 'Select Tricuspid Auscultation Area',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
  },
  {
    id: 'mitral',
    label: 'Mitral',
    title: 'Select Mitral Area',
    buttonTitle: 'Mitral Point: 5th ICS, Left Midclavicular Line (Apex)',
    ariaLabel: 'Select Mitral Auscultation Area',
    color: '#a855f7',
    dotClass: 'bg-purple-500',
  },
];

const GLASS_PANEL_CLASS =
  'pointer-events-auto border border-border bg-card/85 text-card-foreground shadow-lg backdrop-blur-md transition-all';

export function Torso3DPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Torso3DViewer | null>(null);
  const pointBtnRefs = useRef<Partial<Record<AuscultationPointId, HTMLDivElement | null>>>({});

  const isPlaying = useTorsoAudioStore((s) => s.isPlaying);
  const soundSetId = useTorsoAudioStore((s) => s.soundSetId);
  const bpm = useTorsoAudioStore((s) => s.bpm);
  const volume = useTorsoAudioStore((s) => s.volume);
  const spatialMetrics = useTorsoAudioStore((s) => s.spatialMetrics);
  const togglePlayback = useTorsoAudioStore((s) => s.togglePlayback);
  const stopPlayback = useTorsoAudioStore((s) => s.stopPlayback);
  const setSoundSetId = useTorsoAudioStore((s) => s.setSoundSetId);
  const setBpm = useTorsoAudioStore((s) => s.setBpm);
  const setVolume = useTorsoAudioStore((s) => s.setVolume);
  const applySpatialPosition = useTorsoAudioStore((s) => s.applySpatialPosition);
  const resetSpatialMetrics = useTorsoAudioStore((s) => s.resetSpatialMetrics);

  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedPoint, setSelectedPoint] = useState<AuscultationPointDefinition | null>(null);
  const [pinData, setPinData] = useState<PinDropData | null>(null);
  const [pinHudCollapsed, setPinHudCollapsed] = useState(true);
  const [copied, setCopied] = useState(false);

  const [infoCardOpen, setInfoCardOpen] = useState(true);
  const [infoCardCollapsed, setInfoCardCollapsed] = useState(true);

  const [isPinDropEnabled, setIsPinDropEnabled] = useState(true);
  const [isStethoscopeEnabled, setIsStethoscopeEnabled] = useState(true);
  const [isAutoRotate, setIsAutoRotate] = useState(false);
  const [isRotationLocked, setIsRotationLocked] = useState(false);
  const [isWireframe, setIsWireframe] = useState(false);
  // Follows the app-wide theme; the viewer starts dark and is synced below.
  const isDarkMode = useIsDark();
  const setThemePreference = useThemeStore((s) => s.setPreference);
  const viewerDarkRef = useRef(true);

  /** The viewer only exposes a toggle, so flip it when it disagrees with the theme. */
  const syncViewerTheme = useEffectEvent((viewer: Torso3DViewer) => {
    if (viewerDarkRef.current !== isDarkMode) {
      viewerDarkRef.current = viewer.toggleDarkMode();
    }
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const viewer = new Torso3DViewer(container, {
      modelUrl: DEFAULT_MODEL_URL,
      initialPoint: 'aortic',
      enableAutoRotate: false,
      lockRotation: false,
      isDarkMode: true,
      enablePinDrop: true,
      enableStethoscopeDrag: true,
      onPointSelected: (point) => {
        setSelectedPoint(point);
      },
      onPinDrop: (data) => {
        setPinData(data);
        setCopied(false);
        applySpatialPosition(data.modelPosition);
      },
      onStethoscopeMove: (data) => {
        setPinData(data);
        applySpatialPosition(data.modelPosition);
      },
      onLoadingProgress: (percent) => {
        setLoadingProgress(percent);
      },
      onModelLoaded: () => {
        setIsLoaded(true);
        viewer.selectAuscultationPoint('aortic');
      },
      onError: (err) => {
        setLoadError(err.message);
      },
    });

    viewerRef.current = viewer;

    for (const { id } of AUSCULTATION_CONTROLS) {
      const el = pointBtnRefs.current[id];
      if (el) {
        viewer.registerButtonElement(id, el);
      }
    }

    // A new viewer always starts dark.
    viewerDarkRef.current = true;
    syncViewerTheme(viewer);

    return () => {
      stopPlayback();
      viewer.destroy();
      viewerRef.current = null;
    };
  }, [applySpatialPosition, stopPlayback]);

  useEffect(() => {
    if (viewerRef.current) syncViewerTheme(viewerRef.current);
  }, [isDarkMode]);

  const handleTogglePinDrop = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    setIsPinDropEnabled(viewer.togglePinDrop());
  }, []);

  const handleToggleStethoscope = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    setIsStethoscopeEnabled(viewer.toggleStethoscopeMode());
  }, []);

  const handleClearPin = useCallback(() => {
    viewerRef.current?.clearPin();
    setPinData(null);
    resetSpatialMetrics();
  }, [resetSpatialMetrics]);

  const handleToggleInfoDock = useCallback(() => {
    if (!infoCardOpen) {
      setInfoCardOpen(true);
      setInfoCardCollapsed(false);
    } else {
      setInfoCardCollapsed((prev) => !prev);
    }
  }, [infoCardOpen]);

  const handleToggleWireframe = useCallback(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;
    setIsWireframe(viewer.toggleWireframe());
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case ' ':
        case 's':
          e.preventDefault();
          void togglePlayback();
          break;
        case 'l':
          handleToggleStethoscope();
          break;
        case '1':
        case 'a':
          viewerRef.current?.selectAuscultationPoint('aortic');
          break;
        case '2':
        case 'p':
          viewerRef.current?.selectAuscultationPoint('pulmonic');
          break;
        case '3':
        case 't':
          viewerRef.current?.selectAuscultationPoint('tricuspid');
          break;
        case '4':
        case 'm':
          viewerRef.current?.selectAuscultationPoint('mitral');
          break;
        case 'r':
          viewerRef.current?.resetCamera();
          break;
        case 'w':
          handleToggleWireframe();
          break;
        case 'd':
          handleTogglePinDrop();
          break;
        case 'c':
          handleClearPin();
          break;
        case 'i':
          handleToggleInfoDock();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    handleClearPin,
    handleToggleInfoDock,
    handleTogglePinDrop,
    handleToggleStethoscope,
    handleToggleWireframe,
    togglePlayback,
  ]);

  const handleCopyCoords = () => {
    if (!pinData) return;
    const copyText = `[${pinData.modelPosition.join(', ')}]`;
    navigator.clipboard
      .writeText(copyText)
      .then(() => {
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
        }, 2000);
      })
      .catch((err: unknown) => {
        console.warn('Clipboard copy failed:', err);
      });
  };

  const activePointId = selectedPoint?.id ?? 'aortic';

  return (
    <div
      className={`relative flex min-h-0 w-full flex-1 flex-col overflow-hidden transition-colors duration-300 ${
        isDarkMode ? 'dark bg-zinc-950 text-zinc-50' : 'bg-zinc-100 text-zinc-900'
      }`}
      data-testid="torso-3d-page"
    >
      {/* Floating Audio Auscultation Control Bar */}
      <div className="pointer-events-none absolute inset-x-2 top-2 z-50 flex justify-center md:inset-x-4 md:top-4">
        <div
          className={`${GLASS_PANEL_CLASS} flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl px-3 py-1.5 md:flex-nowrap md:gap-3 md:rounded-full md:px-3.5`}
          role="region"
          aria-label="Cardiac Auscultation Controls"
        >
          <button
            type="button"
            className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
              isPlaying
                ? 'border-emerald-500 bg-emerald-500/20 text-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                : 'border-red-500/40 bg-red-500/15 text-red-500 hover:-translate-y-0.5 hover:bg-red-500/25'
            }`}
            title="Start/Stop Heartbeat Auscultation (Space or S)"
            aria-pressed={isPlaying}
            onClick={() => {
              void togglePlayback();
            }}
          >
            <span>{isPlaying ? '⏸' : '▶'}</span>
            <span>{isPlaying ? 'Pause' : 'Auscultate'}</span>
          </button>

          <div className="hidden h-5 w-px bg-border sm:block" />

          <div className="flex items-center gap-1.5">
            <label
              htmlFor="torso-select-condition"
              className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
            >
              Condition:
            </label>
            <select
              id="torso-select-condition"
              className="max-w-36 cursor-pointer rounded-md border border-border bg-background/80 px-2 py-1 text-xs font-semibold text-foreground outline-none focus:border-red-500 md:max-w-44"
              title="Select Cardiac Pathology Sound Set"
              value={soundSetId}
              onChange={(e) => {
                setSoundSetId(e.target.value);
              }}
            >
              {TORSO_SOUND_SETS.map((set) => (
                <option key={set.id} value={set.id}>
                  {set.label}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden h-5 w-px bg-border sm:block" />

          <div className="flex items-center gap-1.5" title="Heart Rate (BPM)">
            <label
              htmlFor="torso-slider-bpm"
              className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
            >
              BPM:
            </label>
            <input
              type="range"
              id="torso-slider-bpm"
              min={40}
              max={160}
              value={bpm}
              step={1}
              className="h-1 w-14 cursor-pointer accent-red-500 md:w-16"
              onChange={(e) => {
                setBpm(Number(e.target.value));
              }}
            />
            <span className="min-w-7 font-mono text-[11px] font-bold">{bpm}</span>
          </div>

          <div className="hidden h-5 w-px bg-border sm:block" />

          <div className="flex items-center gap-1.5" title="Stethoscope Volume">
            <label
              htmlFor="torso-slider-volume"
              className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
            >
              Vol:
            </label>
            <input
              type="range"
              id="torso-slider-volume"
              min={0}
              max={100}
              value={volume}
              step={1}
              className="h-1 w-14 cursor-pointer accent-red-500 md:w-16"
              onChange={(e) => {
                setVolume(Number(e.target.value));
              }}
            />
            <span className="min-w-8 font-mono text-[11px] font-bold">{volume}%</span>
          </div>
        </div>
      </div>

      {/* 3D WebGL Canvas Container */}
      <main
        ref={containerRef}
        className="relative h-full w-full flex-1 touch-none [&_canvas]:block [&_canvas]:h-full! [&_canvas]:w-full!"
        aria-label="3D Anatomical Torso Canvas"
      >
        {!isLoaded && (
          <div
            className={`${GLASS_PANEL_CLASS} absolute top-1/2 left-1/2 z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3.5 rounded-2xl px-9 py-7 text-center`}
          >
            {loadError ? (
              <>
                <div className="font-bold text-red-500">Error Loading Model</div>
                <div className="text-xs text-muted-foreground">{loadError}</div>
              </>
            ) : (
              <>
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-border border-t-red-500" />
                <div className="text-sm font-semibold">Loading 3D Auscultation Torso...</div>
                <div className="text-xs text-muted-foreground">{loadingProgress}%</div>
              </>
            )}
          </div>
        )}

        {/* 2D Overlay Auscultation Buttons (Projected from 3D Anchors) */}
        {AUSCULTATION_CONTROLS.map((pt) => {
          const isActive = activePointId === pt.id;
          return (
            <div
              key={pt.id}
              ref={(el) => {
                pointBtnRefs.current[pt.id] = el;
              }}
              className="pointer-events-auto absolute z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-opacity duration-200"
              style={{ display: 'none' }}
            >
              <button
                type="button"
                className="group relative flex cursor-pointer flex-col items-center gap-1 border-none bg-transparent p-1 outline-none"
                data-point={pt.id}
                title={pt.buttonTitle}
                aria-label={pt.ariaLabel}
              >
                <span
                  className={`relative h-5.5 w-5.5 rounded-full border-[3px] border-white shadow-md transition-all duration-200 ${pt.dotClass} ${
                    isActive
                      ? 'scale-140 shadow-[0_0_22px_#ffffff]'
                      : 'group-hover:scale-125 group-hover:shadow-[0_0_16px_rgba(255,255,255,0.8)]'
                  }`}
                >
                  {isActive && (
                    <span className="pointer-events-none absolute -inset-1.5 animate-ping rounded-full border-2 border-white/80" />
                  )}
                </span>
                <span
                  className={`pointer-events-none rounded-md border border-border px-1.5 py-0.5 text-[11px] tracking-wide whitespace-nowrap shadow-sm backdrop-blur-md transition-all ${
                    isActive
                      ? 'translate-y-0.5 bg-foreground font-extrabold text-background'
                      : 'bg-card/85 font-bold text-card-foreground'
                  }`}
                >
                  {pt.label}
                </span>
              </button>
            </div>
          );
        })}
      </main>

      {/* Clinical Information Card */}
      {infoCardOpen && (
        <aside
          className={`${GLASS_PANEL_CLASS} absolute right-2 bottom-24 z-40 rounded-xl md:right-4 md:bottom-20 ${
            infoCardCollapsed
              ? 'w-auto max-w-[min(260px,calc(100vw-2rem))] px-2.5 py-1.5'
              : 'w-72 max-w-[calc(100vw-2rem)] px-3.5 py-2.5'
          }`}
          aria-live="polite"
        >
          <div
            className={`flex cursor-pointer items-center justify-between gap-2 select-none ${
              infoCardCollapsed ? '' : 'mb-2 border-b border-border pb-1.5'
            }`}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('.info-card-actions')) return;
              setInfoCardCollapsed((prev) => !prev);
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold tracking-tight whitespace-nowrap">
                {selectedPoint?.name ?? 'Aortic Area'}
              </span>
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap text-white"
                style={{ backgroundColor: selectedPoint?.color ?? '#ef4444' }}
              >
                {selectedPoint ? selectedPoint.id.toUpperCase() : 'Aortic'}
              </span>
            </div>
            <div className="info-card-actions flex items-center gap-0.5">
              <button
                type="button"
                className={`inline-flex cursor-pointer items-center justify-center rounded px-1 py-0.5 text-sm text-muted-foreground transition-all hover:bg-accent hover:text-foreground ${
                  infoCardCollapsed ? '-rotate-90' : ''
                }`}
                title="Minimize/Expand Info"
                aria-label="Toggle Clinical Details"
                onClick={(e) => {
                  e.stopPropagation();
                  setInfoCardCollapsed((prev) => !prev);
                }}
              >
                ▾
              </button>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center justify-center rounded px-1 py-0.5 text-sm text-muted-foreground transition-all hover:bg-accent hover:text-foreground"
                title="Close Info Card"
                aria-label="Close Clinical Details"
                onClick={(e) => {
                  e.stopPropagation();
                  setInfoCardOpen(false);
                }}
              >
                ✕
              </button>
            </div>
          </div>
          {!infoCardCollapsed && (
            <div className="flex max-h-[min(300px,40vh)] flex-col gap-1.5 overflow-y-auto">
              <div>
                <div className="mb-0.5 text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                  Anatomical Landmark
                </div>
                <div className="text-[11.5px] leading-snug">
                  {selectedPoint?.landmark ?? '2nd Intercostal Space, Right Sternal Border'}
                </div>
              </div>
              <div>
                <div className="mb-0.5 text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                  Auscultatory Acoustics
                </div>
                <div className="text-[11.5px] leading-snug">
                  {selectedPoint?.soundDescription ?? 'S2 louder than S1 (A2 aortic closure)'}
                </div>
              </div>
              <div>
                <div className="mb-0.5 text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                  Clinical Highlights
                </div>
                <div className="text-[11.5px] leading-snug">
                  {selectedPoint?.clinicalSignificance ??
                    'Best site to detect Aortic Stenosis and Aortic Regurgitation.'}
                </div>
              </div>
              <div>
                <div className="mb-0.5 text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                  Primary Pathology
                </div>
                <div className="text-[11.5px] leading-snug">
                  {selectedPoint?.primaryCondition ??
                    'Systolic ejection murmur of Aortic Stenosis radiating to carotids.'}
                </div>
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Stethoscope & Coordinates HUD */}
      {pinData && (
        <div
          className={`${GLASS_PANEL_CLASS} absolute top-28 left-2 z-40 rounded-xl md:top-20 md:left-4 ${
            pinHudCollapsed
              ? 'w-auto max-w-[min(260px,calc(100vw-2rem))] px-2.5 py-1.5'
              : 'w-72 max-w-[calc(100vw-2rem)] px-3 py-2'
          }`}
          aria-live="polite"
        >
          <div
            className={`flex cursor-pointer items-center justify-between gap-2 select-none ${
              pinHudCollapsed ? '' : 'mb-1.5 border-b border-border pb-1.5'
            }`}
            onClick={(e) => {
              if ((e.target as HTMLElement).closest('.pin-hud-actions')) return;
              setPinHudCollapsed((prev) => !prev);
            }}
          >
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
              <span className="text-xs font-bold tracking-tight whitespace-nowrap">
                Stethoscope
              </span>
              {spatialMetrics && (
                <span className="rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap text-red-500">
                  {spatialMetrics.nearestValveLabel} {spatialMetrics.nearestPct}%
                </span>
              )}
            </div>
            <div className="pin-hud-actions flex items-center gap-0.5">
              <button
                type="button"
                className={`inline-flex cursor-pointer items-center justify-center rounded px-1 py-0.5 text-sm text-muted-foreground transition-all hover:bg-accent hover:text-foreground ${
                  pinHudCollapsed ? '-rotate-90' : ''
                }`}
                title="Minimize/Expand HUD"
                aria-label="Toggle Auscultation Details"
                onClick={(e) => {
                  e.stopPropagation();
                  setPinHudCollapsed((prev) => !prev);
                }}
              >
                ▾
              </button>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center justify-center rounded px-1 py-0.5 text-xs text-muted-foreground transition-all hover:bg-accent hover:text-foreground"
                title="Clear Pin (C)"
                aria-label="Clear dropped pin"
                onClick={handleClearPin}
              >
                ✕
              </button>
            </div>
          </div>
          {!pinHudCollapsed && (
            <div className="flex flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                    Proximity
                  </span>
                  <span className="text-[11px] font-semibold">
                    {spatialMetrics
                      ? `${spatialMetrics.nearestValveLabel} (${String(spatialMetrics.nearestPct)}%)`
                      : '—'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                    Spatial Level
                  </span>
                  <span className="text-[11px] font-semibold">
                    {spatialMetrics ? `${String(spatialMetrics.spatialGainPct)}%` : '—'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                    Tissue Filter
                  </span>
                  <span className="text-[11px] font-semibold">
                    {spatialMetrics ? `${spatialMetrics.tissueLowpassHz.toLocaleString()} Hz` : '—'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                    Surface Normal
                  </span>
                  <code className="px-0.5 font-mono text-[10px] text-muted-foreground">
                    [{pinData.normal.join(', ')}]
                  </code>
                </div>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[9px] font-bold tracking-wider text-muted-foreground uppercase">
                  Model [x, y, z]
                </span>
                <code className="rounded-md border border-border bg-muted/60 px-1.5 py-0.5 font-mono text-[11px] font-bold text-red-500">
                  [{pinData.modelPosition.join(', ')}]
                </code>
              </div>
              <button
                type="button"
                className={`mt-0.5 flex cursor-pointer items-center justify-center rounded-md border px-2 py-1 text-[11px] font-semibold transition-all ${
                  copied
                    ? 'border-transparent bg-emerald-500 text-white'
                    : 'border-border bg-muted/60 text-foreground hover:bg-accent'
                }`}
                onClick={handleCopyCoords}
              >
                {copied ? 'Copied!' : 'Copy Model Coordinates'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Interactive Controls Dock */}
      <nav
        className={`${GLASS_PANEL_CLASS} absolute bottom-2.5 left-1/2 z-50 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 overflow-x-auto rounded-2xl px-2.5 py-1.5 md:bottom-6 md:max-w-[calc(100vw-2rem)] md:flex-nowrap md:gap-3 md:rounded-full md:px-4 md:py-2.5`}
        aria-label="Viewer Controls"
      >
        <div className="flex items-center gap-1 border-r border-border pr-2 md:gap-1.5 md:pr-3">
          {AUSCULTATION_CONTROLS.map((pt) => {
            const isActive = activePointId === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                className={`flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-all md:px-3 md:py-1.5 md:text-xs ${
                  isActive
                    ? 'bg-foreground font-bold text-background'
                    : 'bg-muted/60 text-foreground hover:bg-accent'
                }`}
                aria-pressed={isActive}
                title={pt.title}
                onClick={() => {
                  viewerRef.current?.selectAuscultationPoint(pt.id);
                }}
              >
                <span className={`h-2 w-2 rounded-full ${pt.dotClass}`} />
                <span>{pt.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 md:gap-1.5">
          <button
            type="button"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-sm transition-all hover:-translate-y-0.5 md:h-9 md:w-9 md:text-base ${
              isPinDropEnabled
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-foreground hover:bg-accent'
            }`}
            title="Toggle Pin Drop Mode (Click model to drop red pin)"
            aria-label="Toggle Pin Drop"
            onClick={handleTogglePinDrop}
          >
            📍
          </button>
          <button
            type="button"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-sm transition-all hover:-translate-y-0.5 md:h-9 md:w-9 md:text-base ${
              isStethoscopeEnabled
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-foreground hover:bg-accent'
            }`}
            title="Toggle Stethoscope Mode: Drag across chest to listen live (L)"
            aria-label="Toggle Stethoscope Drag Mode"
            onClick={handleToggleStethoscope}
          >
            🩺
          </button>
          <button
            type="button"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-sm transition-all hover:-translate-y-0.5 md:h-9 md:w-9 md:text-base ${
              infoCardOpen && !infoCardCollapsed
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-foreground hover:bg-accent'
            }`}
            title="Toggle Clinical Information (I)"
            aria-label="Toggle Clinical Information"
            onClick={handleToggleInfoDock}
          >
            ℹ️
          </button>
          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border bg-muted/60 text-sm text-foreground transition-all hover:-translate-y-0.5 hover:bg-accent md:h-9 md:w-9 md:text-base"
            title="Reset View Angle"
            aria-label="Reset Camera View"
            onClick={() => {
              viewerRef.current?.resetCamera();
            }}
          >
            ↻
          </button>
          <button
            type="button"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-sm transition-all hover:-translate-y-0.5 md:h-9 md:w-9 md:text-base ${
              isAutoRotate
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-foreground hover:bg-accent'
            }`}
            title="Toggle Auto-Rotation"
            aria-label="Toggle Auto Rotate"
            onClick={() => {
              const viewer = viewerRef.current;
              if (viewer) setIsAutoRotate(viewer.toggleAutoRotate());
            }}
          >
            ⟳
          </button>
          <button
            type="button"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-sm transition-all hover:-translate-y-0.5 md:h-9 md:w-9 md:text-base ${
              isRotationLocked
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-foreground hover:bg-accent'
            }`}
            title="Toggle Anatomical View Lock"
            aria-label="Lock Rotation to Front"
            onClick={() => {
              const viewer = viewerRef.current;
              if (viewer) setIsRotationLocked(viewer.toggleRotationLock());
            }}
          >
            {isRotationLocked ? '🔒' : '🔓'}
          </button>
          <button
            type="button"
            className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border text-sm transition-all hover:-translate-y-0.5 md:h-9 md:w-9 md:text-base ${
              isWireframe
                ? 'bg-foreground text-background'
                : 'bg-muted/60 text-foreground hover:bg-accent'
            }`}
            title="Toggle Wireframe Mode"
            aria-label="Toggle Wireframe"
            onClick={handleToggleWireframe}
          >
            ⬡
          </button>
          <button
            type="button"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-border bg-muted/60 text-sm text-foreground transition-all hover:-translate-y-0.5 hover:bg-accent md:h-9 md:w-9 md:text-base"
            title="Toggle Dark/Light Mode"
            aria-label="Toggle Theme"
            onClick={() => {
              setThemePreference(isDarkMode ? 'light' : 'dark');
            }}
          >
            {isDarkMode ? '🌙' : '🔆'}
          </button>
        </div>
      </nav>
    </div>
  );
}
