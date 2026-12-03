import { useTunerStore } from '../../store';
import { FIELD_CLASS, LABEL_CLASS } from './fieldStyles';
import { SchemaJsonCard } from './SchemaJsonCard';

export function JsonExportPanel() {
  const soundSet = useTunerStore((s) => s.soundSet);
  const validationError = useTunerStore((s) => s.validationError);
  const updateSoundSetMetadata = useTunerStore((s) => s.updateSoundSetMetadata);
  const exportJson = useTunerStore((s) => s.exportJson);
  const importJson = useTunerStore((s) => s.importJson);

  return (
    <SchemaJsonCard
      title="Sound Set Metadata & JSON Schema"
      fileName={`${soundSet.id || 'sound-set'}.json`}
      json={exportJson()}
      validationError={validationError}
      onImport={importJson}
      importPlaceholder='{"id": "...", "label": "...", "events": [...]}'
      previewLabel="Live Zod Schema JSON"
      testIds={{
        error: 'validation-error',
        copy: 'copy-json-btn',
        toggleImport: 'toggle-import-btn',
        textarea: 'import-textarea',
        applyImport: 'apply-import-btn',
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="soundset-label" className={LABEL_CLASS}>
            Set Name / Label
          </label>
          <input
            id="soundset-label"
            type="text"
            className={FIELD_CLASS}
            value={soundSet.label}
            onChange={(e) => {
              updateSoundSetMetadata(e.target.value, soundSet.id, soundSet.description);
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="soundset-id" className={LABEL_CLASS}>
            Set Identifier (id)
          </label>
          <input
            id="soundset-id"
            type="text"
            className={FIELD_CLASS}
            value={soundSet.id}
            onChange={(e) => {
              updateSoundSetMetadata(soundSet.label, e.target.value, soundSet.description);
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="soundset-desc" className={LABEL_CLASS}>
          Description
        </label>
        <input
          id="soundset-desc"
          type="text"
          className={FIELD_CLASS}
          value={soundSet.description ?? ''}
          onChange={(e) => {
            updateSoundSetMetadata(soundSet.label, soundSet.id, e.target.value);
          }}
          placeholder="Clinical description or notes for learners"
        />
      </div>
    </SchemaJsonCard>
  );
}
