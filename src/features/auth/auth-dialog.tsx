import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Loader2, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useAuth } from './auth-context';
import { isCloudMode } from '@/lib/api';

interface AuthDialogContextValue {
  open: () => void;
  close: () => void;
  isOpen: boolean;
}

const AuthDialogContext = createContext<AuthDialogContextValue | null>(null);

const emailSchema = z.object({
  email: z.string().email(),
});
type EmailValues = z.infer<typeof emailSchema>;

export function AuthDialogProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { signInWithMagicLink, signInWithGoogle, signInDemo, user } = useAuth();
  const cloud = isCloudMode();

  const form = useForm<EmailValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  });

  const close = useCallback(() => {
    setIsOpen(false);
    setSentTo(null);
    form.reset();
  }, [form]);

  const open = useCallback(() => {
    if (user) return;
    setIsOpen(true);
  }, [user]);

  const onSubmit = form.handleSubmit(async (values) => {
    const result = await signInWithMagicLink(values.email);
    if (result.error) {
      toast.error(t('auth.error'));
      return;
    }
    if (cloud) {
      setSentTo(values.email);
    } else {
      toast.success(t('auth.signedIn'));
      close();
    }
  });

  const handleGoogle = async () => {
    const result = await signInWithGoogle();
    if (result.error) {
      toast.error(t('auth.error'));
      return;
    }
    if (!cloud) close();
  };

  const handleDemo = async (role: 'user' | 'admin') => {
    await signInDemo(role);
    toast.success(t('auth.signedIn'));
    close();
  };

  const value = useMemo(() => ({ open, close, isOpen }), [open, close, isOpen]);

  return (
    <AuthDialogContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={(next) => (next ? setIsOpen(true) : close())}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mb-2 flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="size-5" aria-hidden="true" />
            </div>
            <DialogTitle>{t('auth.title')}</DialogTitle>
            <DialogDescription>{t('auth.subtitle')}</DialogDescription>
          </DialogHeader>

          {sentTo ? (
            <div className="space-y-3 rounded-xl bg-secondary/60 p-4">
              <h3 className="text-sm font-semibold">{t('auth.sentTitle')}</h3>
              <p className="text-sm text-muted-foreground">{t('auth.sentBody')}</p>
              <p className="text-sm font-medium">{sentTo}</p>
              <Button variant="outline" onClick={() => setSentTo(null)}>
                {t('auth.sendLink')}
              </Button>
            </div>
          ) : (
            <>
              <form className="space-y-3" onSubmit={onSubmit} noValidate>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email">{t('auth.emailLabel')}</Label>
                  <Input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    placeholder={t('auth.emailPlaceholder')}
                    aria-invalid={Boolean(form.formState.errors.email)}
                    {...form.register('email')}
                  />
                  {form.formState.errors.email && (
                    <p className="text-xs text-destructive" role="alert">
                      {t('auth.invalidEmail')}
                    </p>
                  )}
                </div>
                <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Mail className="size-4" aria-hidden="true" />
                  )}
                  {form.formState.isSubmitting ? t('auth.sending') : t('auth.sendLink')}
                </Button>
              </form>

              <div className="flex items-center gap-3">
                <Separator className="flex-1" />
                <span className="text-xs uppercase text-muted-foreground">{t('auth.or')}</span>
                <Separator className="flex-1" />
              </div>

              <Button variant="outline" className="w-full" onClick={() => void handleGoogle()}>
                {t('auth.google')}
              </Button>

              {!cloud && (
                <div className="space-y-2 rounded-xl border border-dashed bg-secondary/40 p-3">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    {t('auth.demoTitle')}
                  </h3>
                  <p className="text-xs text-muted-foreground">{t('auth.demoBody')}</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => void handleDemo('user')}>
                      {t('auth.demoUser')}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => void handleDemo('admin')}>
                      {t('auth.demoAdmin')}
                    </Button>
                  </div>
                </div>
              )}

              <Button variant="ghost" className="w-full" onClick={close}>
                {t('auth.continueAsGuest')}
              </Button>
              <p className="text-center text-xs text-muted-foreground">{t('auth.optionalNote')}</p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AuthDialogContext.Provider>
  );
}

export function useAuthDialog(): AuthDialogContextValue {
  const context = useContext(AuthDialogContext);
  if (!context) throw new Error('useAuthDialog must be used inside <AuthDialogProvider>');
  return context;
}
