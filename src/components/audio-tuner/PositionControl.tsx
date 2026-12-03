import { LANDMARK_OPTIONS, type Landmark, type Position } from '../../store';
import { FIELD_CLASS, LABEL_CLASS } from './fieldStyles';

type OffsetMode = 'exact' | 'ms' | 'fraction';

interface PositionControlProps {
  label: string;
  value: Position;
  onChange: (next: Position) => void;
  testIdPrefix: string;
}

function getOffsetMode(pos: Position): OffsetMode {
  if (pos.fraction !== undefined) return 'fraction';
  if (pos.ms !== undefined) return 'ms';
  return 'exact';
}

export function PositionControl({ label, value, onChange, testIdPrefix }: PositionControlProps) {
  const mode = getOffsetMode(value);

  const handleAnchorChange = (anchor: Landmark) => {
    if (anchor === 'nextS1' && mode === 'fraction') {
      onChange({ anchor, ms: -90 });
      return;
    }
    if (mode === 'ms') onChange({ anchor, ms: value.ms ?? 0 });
    else if (mode === 'fraction') onChange({ anchor, fraction: value.fraction ?? 0.5 });
    else onChange({ anchor });
  };

  const handleModeChange = (nextMode: OffsetMode) => {
    if (nextMode === 'exact') onChange({ anchor: value.anchor });
    else if (nextMode === 'ms') onChange({ anchor: value.anchor, ms: value.ms ?? 0 });
    else if (value.anchor !== 'nextS1') {
      onChange({ anchor: value.anchor, fraction: value.fraction ?? 0.5 });
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <span className={LABEL_CLASS}>{label}</span>
      <div className="grid grid-cols-3 gap-2">
        <select
          aria-label={`${label} anchor`}
          className={FIELD_CLASS}
          value={value.anchor}
          onChange={(e) => {
            handleAnchorChange(e.target.value as Landmark);
          }}
          data-testid={`${testIdPrefix}-anchor`}
        >
          {LANDMARK_OPTIONS.map((lm) => (
            <option key={lm} value={lm}>
              {lm}
            </option>
          ))}
        </select>

        <select
          aria-label={`${label} offset unit`}
          className={FIELD_CLASS}
          value={mode}
          onChange={(e) => {
            handleModeChange(e.target.value as OffsetMode);
          }}
          data-testid={`${testIdPrefix}-mode`}
        >
          <option value="exact">At Landmark</option>
          <option value="ms">Offset (ms)</option>
          {value.anchor !== 'nextS1' && <option value="fraction">Fraction (0–1)</option>}
        </select>

        {mode === 'exact' ? (
          <div className="flex h-8 items-center rounded-md border border-dashed border-border px-2.5 text-xs text-muted-foreground">
            0 offset
          </div>
        ) : mode === 'ms' ? (
          <input
            type="number"
            step={5}
            aria-label={`${label} ms`}
            className={FIELD_CLASS}
            value={value.ms ?? 0}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (!Number.isNaN(num)) onChange({ anchor: value.anchor, ms: num });
            }}
            data-testid={`${testIdPrefix}-value`}
          />
        ) : (
          <input
            type="number"
            min={0}
            max={1}
            step={0.05}
            aria-label={`${label} fraction`}
            className={FIELD_CLASS}
            value={value.fraction ?? 0}
            onChange={(e) => {
              const num = Number(e.target.value);
              if (!Number.isNaN(num)) {
                onChange({ anchor: value.anchor, fraction: Math.max(0, Math.min(1, num)) });
              }
            }}
            data-testid={`${testIdPrefix}-value`}
          />
        )}
      </div>
    </div>
  );
}
