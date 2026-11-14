import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/states';
import { useCategories, useSaveItem } from '@/lib/api/hooks';
import { cn } from '@/lib/utils';
import { csvTemplate, parseCsv, type CsvRow } from './csv';

/** CSV import: preview with per-row validation before writing anything. */
export function AdminImportTab() {
  const { t } = useTranslation();
  const { data: categories, isLoading } = useCategories();
  const saveItem = useSaveItem();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<CsvRow[]>([]);
  const [fatal, setFatal] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const validRows = useMemo(() => rows.filter((row) => row.input !== null), [rows]);
  const invalidRows = rows.length - validRows.length;

  const reset = () => {
    setFileName(null);
    setRows([]);
    setFatal(false);
    setImportedCount(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setFileName(file.name);
      setImportedCount(null);
      try {
        const text = await file.text();
        const result = parseCsv(text, categories ?? []);
        setFatal(result.fatal);
        setRows(result.rows);
        if (result.fatal) toast.error(t('admin.csv.parseError'));
      } catch {
        setFatal(true);
        setRows([]);
        toast.error(t('admin.csv.parseError'));
      }
    },
    [categories, t],
  );

  const downloadTemplate = () => {
    const blob = new Blob([`\uFEFF${csvTemplate()}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'queplan-plantilla.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const runImport = async () => {
    if (validRows.length === 0) return;
    setImporting(true);
    let imported = 0;
    try {
      for (const row of validRows) {
        if (!row.input) continue;
        await saveItem.mutateAsync(row.input);
        imported += 1;
      }
      setImportedCount(imported);
      toast.success(t('admin.csv.importSuccess', { count: imported }));
    } catch {
      toast.error(t('admin.csv.importError'));
      setImportedCount(imported > 0 ? imported : null);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSpreadsheet className="size-4 text-primary" aria-hidden="true" />
            {t('admin.csv.title')}
          </CardTitle>
          <CardDescription>{t('admin.csv.description')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id="admin-csv-file"
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
            <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
              <Upload className="size-4" aria-hidden="true" />
              {t('admin.csv.chooseFile')}
            </Button>
            <Button type="button" variant="ghost" onClick={downloadTemplate}>
              <Download className="size-4" aria-hidden="true" />
              {t('admin.csv.downloadTemplate')}
            </Button>
            {fileName && (
              <span className="text-xs text-muted-foreground">
                {t('admin.csv.selectedFile', { name: fileName })}
              </span>
            )}
          </div>

          <p className="rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
            {t('admin.csv.requirements')}
          </p>

          {importedCount !== null && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl bg-success/10 p-3 text-sm text-success"
            >
              <CheckCircle2 className="size-4" aria-hidden="true" />
              {t('admin.csv.importSuccess', { count: importedCount })}
            </div>
          )}
        </CardContent>
      </Card>

      {fileName && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>{t('admin.csv.preview')}</CardTitle>
              <CardDescription className="flex flex-wrap gap-2 pt-1">
                <Badge variant="success">
                  {t('admin.csv.validRows', { count: validRows.length })}
                </Badge>
                {invalidRows > 0 && (
                  <Badge variant="destructive">
                    {t('admin.csv.invalidRows', { count: invalidRows })}
                  </Badge>
                )}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" onClick={reset} disabled={importing}>
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                onClick={() => void runImport()}
                disabled={importing || validRows.length === 0}
              >
                {importing ? t('admin.csv.importing') : t('admin.csv.import')}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : fatal ? (
              <EmptyState
                icon={<AlertTriangle className="size-6" aria-hidden="true" />}
                title={t('admin.csv.parseError')}
              />
            ) : rows.length === 0 ? (
              <EmptyState title={t('admin.csv.noRows')} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-2 py-2 font-medium">{t('admin.csv.row')}</th>
                      <th className="px-2 py-2 font-medium">{t('admin.form.nameEs')}</th>
                      <th className="px-2 py-2 font-medium">{t('admin.form.type')}</th>
                      <th className="px-2 py-2 font-medium">{t('admin.form.status')}</th>
                      <th className="px-2 py-2 font-medium">{t('admin.csv.errors')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr
                        key={row.line}
                        className={cn(
                          'border-b last:border-0',
                          row.issues.length > 0 && 'bg-destructive/5',
                        )}
                      >
                        <td className="px-2 py-2 tabular-nums text-muted-foreground">{row.line}</td>
                        <td className="max-w-48 truncate px-2 py-2 font-medium">
                          {row.input?.nameEs ?? '—'}
                        </td>
                        <td className="px-2 py-2">
                          {row.input ? t(`types.${row.input.type}`) : '—'}
                        </td>
                        <td className="px-2 py-2">
                          {row.input ? t(`admin.statuses.${row.input.status}`) : '—'}
                        </td>
                        <td className="px-2 py-2">
                          {row.issues.length === 0 ? (
                            <Badge variant="success">{t('common.ok')}</Badge>
                          ) : (
                            <ul className="space-y-0.5 text-xs text-destructive">
                              {row.issues.map((issue, index) => (
                                <li key={`${issue.field}-${issue.code}-${index}`}>
                                  {issue.field}: {t(`admin.csv.rowErrors.${issue.code}`)}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
