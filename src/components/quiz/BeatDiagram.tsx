import { getQuestionBeat, type BeatMark, type QuizQuestion } from '../../store';

const WIDTH = 600;
const HEIGHT = 104;
const PAD_X = 16;
const BASELINE_Y = 70;
const LABEL_Y = 92;

const LABELS: Record<BeatMark['component'], string> = {
  S1: 'S1',
  S2: 'S2',
  S3: 'S3',
  S4: 'S4',
  click: 'Click',
  openingSnap: 'Opening snap',
  ejectionClick: 'Ejection click',
  systolicMurmur: 'Murmur',
  diastolicMurmur: 'Murmur',
  continuousMurmur: 'Murmur',
  rub: 'Rub',
};

/** The outline of a murmur between x0 and x1, rising to `top` per its shape. */
function murmurPoints(shape: string, x0: number, x1: number, top: number): string {
  const y = BASELINE_Y;
  const mid = (x0 + x1) / 2;
  switch (shape) {
    case 'crescendo':
      return `${String(x0)},${String(y)} ${String(x1)},${String(top)} ${String(x1)},${String(y)}`;
    case 'decrescendo':
      return `${String(x0)},${String(y)} ${String(x0)},${String(top)} ${String(x1)},${String(y)}`;
    case 'diamond':
      return `${String(x0)},${String(y)} ${String(mid)},${String(top)} ${String(x1)},${String(y)}`;
    default:
      return `${String(x0)},${String(y)} ${String(x0)},${String(top)} ${String(x1)},${String(top)} ${String(x1)},${String(y)}`;
  }
}

/**
 * One heartbeat of the question's sound, drawn to time: systole shaded,
 * S1 and S2 as tall bars, and any extra sound or murmur in the accent colour.
 * Shown with the feedback so students see where the sound they heard falls.
 */
export function BeatDiagram({ question }: { question: QuizQuestion }) {
  const beat = getQuestionBeat(question);
  if (!beat) return null;

  const x = (ms: number) => PAD_X + (ms / beat.cycleMs) * (WIDTH - 2 * PAD_X);
  const labelled = new Set<string>();
  const description = beat.marks
    .map((m) =>
      m.kind === 'transient'
        ? `${LABELS[m.component]} at ${String(Math.round(m.atMs))} ms`
        : `${LABELS[m.component]} from ${String(Math.round(m.startMs))} to ${String(Math.round(m.endMs))} ms`,
    )
    .join(', ');

  return (
    <figure className="m-0 space-y-1">
      <svg
        viewBox={`0 0 ${String(WIDTH)} ${String(HEIGHT)}`}
        className="h-auto w-full"
        role="img"
        aria-label={`One heartbeat at ${String(beat.bpm)} BPM: ${description}.`}
      >
        <rect
          x={x(0)}
          y={14}
          width={x(beat.s2Ms) - x(0)}
          height={BASELINE_Y - 14}
          fill="var(--muted)"
        />
        <text
          x={(x(0) + x(beat.s2Ms)) / 2}
          y={10}
          textAnchor="middle"
          className="fill-muted-foreground text-[11px]"
        >
          Systole
        </text>
        <text
          x={(x(beat.s2Ms) + x(beat.cycleMs)) / 2}
          y={10}
          textAnchor="middle"
          className="fill-muted-foreground text-[11px]"
        >
          Diastole
        </text>
        <line
          x1={x(0)}
          y1={BASELINE_Y}
          x2={x(beat.cycleMs)}
          y2={BASELINE_Y}
          stroke="var(--border)"
          strokeWidth={2}
        />
        <line
          x1={x(beat.cycleMs)}
          y1={30}
          x2={x(beat.cycleMs)}
          y2={BASELINE_Y}
          stroke="var(--muted-foreground)"
          strokeDasharray="4 4"
        />

        {beat.marks.map((m, i) => {
          const isMain = m.component === 'S1' || m.component === 'S2';
          const label = labelled.has(m.component) ? null : LABELS[m.component];
          labelled.add(m.component);

          if (m.kind === 'murmur') {
            const x0 = x(m.startMs);
            const x1 = x(m.endMs);
            return (
              <g key={i}>
                <polygon
                  points={murmurPoints(m.shape, x0, x1, 36)}
                  fill="color-mix(in oklch, var(--primary) 25%, transparent)"
                  stroke="var(--primary)"
                  strokeWidth={2}
                />
                {label !== null && (
                  <text
                    x={(x0 + x1) / 2}
                    y={LABEL_Y}
                    textAnchor="middle"
                    className="fill-primary text-[12px] font-semibold"
                  >
                    {label}
                  </text>
                )}
              </g>
            );
          }

          const cx = x(m.atMs);
          const top = isMain ? 22 : 38;
          return (
            <g key={i}>
              <rect
                x={cx - 4}
                y={top}
                width={8}
                height={BASELINE_Y - top}
                rx={3}
                fill={isMain ? 'var(--foreground)' : 'var(--primary)'}
              />
              {label !== null && (
                <text
                  x={cx}
                  y={LABEL_Y}
                  textAnchor="middle"
                  className={`text-[12px] font-semibold ${isMain ? 'fill-foreground' : 'fill-primary'}`}
                >
                  {label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        One heartbeat of this sound at {beat.bpm} BPM. The dashed line is the next S1.
      </figcaption>
    </figure>
  );
}
