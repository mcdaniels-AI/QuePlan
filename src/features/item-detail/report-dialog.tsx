import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Flag, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { api, isApiError, track } from '@/lib/api';
import { reportReasons, type Item, type ReportReason } from '@/types';
import { cn } from '@/lib/utils';

interface ReportDialogProps {
  item: Item | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReportDialog({ item, open, onOpenChange }: ReportDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setReason(null);
    setNote('');
    setError(null);
  };

  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const submit = async () => {
    if (!item) return;
    if (!reason) {
      setError(t('report.reasonRequired'));
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.submitReport({ itemId: item.id, reason, note: note.trim() || undefined });
      track('report_submit', { itemId: item.id, cityId: item.cityId, meta: { reason } });
      toast.success(t('report.success'));
      close(false);
    } catch (caught) {
      if (isApiError(caught) && caught.code === 'rate_limited') {
        setError(t('report.rateLimited'));
      } else {
        setError(t('report.error'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="mb-1 flex size-10 items-center justify-center rounded-2xl bg-warning/15 text-warning">
            <Flag className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle>{t('report.title')}</DialogTitle>
          <DialogDescription>{t('report.subtitle')}</DialogDescription>
        </DialogHeader>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">{t('report.reasonLabel')}</legend>
          {reportReasons.map((option) => (
            <label
              key={option}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition-colors hover:bg-secondary',
                reason === option && 'border-primary bg-primary/5 font-medium',
              )}
            >
              <input
                type="radio"
                name="report-reason"
                value={option}
                checked={reason === option}
                onChange={() => setReason(option)}
                className="size-4 accent-[hsl(var(--primary))]"
              />
              {t(`report.reasons.${option}`)}
            </label>
          ))}
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="report-note">{t('report.noteLabel')}</Label>
          <Textarea
            id="report-note"
            value={note}
            onChange={(event) => setNote(event.target.value.slice(0, 1000))}
            placeholder={t('report.notePlaceholder')}
            maxLength={1000}
          />
          <p className="text-xs text-muted-foreground">{t('report.noteOptional')}</p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void submit()} disabled={submitting}>
            {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {t('report.submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
