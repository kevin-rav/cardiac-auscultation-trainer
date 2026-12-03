import { useEffect, useState, type ReactNode } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { downloadTextFile } from '@/lib/downloadFile';

interface SchemaJsonCardProps {
  title: string;
  description?: string;
  fileName: string;
  json: string;
  validationError: string | null;
  onImport: (json: string) => boolean;
  onReset?: () => void;
  importPlaceholder: string;
  previewLabel: string;
  copyLabel?: string;
  downloadLabel?: string;
  testIds: {
    error: string;
    copy: string;
    download?: string;
    toggleImport: string;
    textarea: string;
    applyImport: string;
    reset?: string;
  };
  children?: ReactNode;
}

export function SchemaJsonCard({
  title,
  description,
  fileName,
  json,
  validationError,
  onImport,
  onReset,
  importPlaceholder,
  previewLabel,
  copyLabel = 'Copy JSON',
  downloadLabel = 'Download .json',
  testIds,
  children,
}: SchemaJsonCardProps) {
  const [copied, setCopied] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => {
      setCopied(false);
    }, 1500);
    return () => {
      clearTimeout(timer);
    };
  }, [copied]);

  const handleCopy = () => {
    void navigator.clipboard.writeText(json).then(() => {
      setCopied(true);
    });
  };

  const handleImport = () => {
    if (!importText.trim()) return;
    if (onImport(importText)) {
      setShowImport(false);
      setImportText('');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h3 className="text-base font-semibold text-card-foreground">{title}</h3>
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {children}

        {validationError && (
          <div
            className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive"
            role="alert"
            data-testid={testIds.error}
          >
            <strong>Validation Error:</strong> {validationError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopy}
            data-testid={testIds.copy}
          >
            {copied ? 'Copied!' : copyLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              downloadTextFile(fileName, json);
            }}
            data-testid={testIds.download}
          >
            {downloadLabel}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setShowImport((prev) => !prev);
            }}
            data-testid={testIds.toggleImport}
          >
            {showImport ? 'Hide Import' : 'Import JSON'}
          </Button>
          {onReset && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-auto text-muted-foreground hover:text-foreground"
              onClick={onReset}
              data-testid={testIds.reset}
            >
              Reset Defaults
            </Button>
          )}
        </div>

        {showImport && (
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/20 p-3">
            <textarea
              className="min-h-24 w-full rounded-md border border-input bg-background p-2 font-mono text-xs focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              rows={6}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
              }}
              placeholder={importPlaceholder}
              data-testid={testIds.textarea}
            />
            <div>
              <Button
                type="button"
                size="sm"
                onClick={handleImport}
                disabled={!importText.trim()}
                data-testid={testIds.applyImport}
              >
                Apply &amp; Validate JSON
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {previewLabel}
          </span>
          <pre className="max-h-56 overflow-auto rounded-lg border border-border bg-muted/40 p-3 font-mono text-[11px] text-muted-foreground">
            <code>{json}</code>
          </pre>
        </div>
      </CardContent>
    </Card>
  );
}
