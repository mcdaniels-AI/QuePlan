import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Send,
  Store,
} from 'lucide-react';
import { PublicLayout } from '@/components/layout/public-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCity } from '@/hooks/use-city';
import { useLocale } from '@/features/i18n/use-locale';
import { api } from '@/lib/api';
import { digitsOnly, getLocalized, isProbablyUrl } from '@/lib/utils';

const socialLink = z
  .string()
  .trim()
  .min(2)
  .refine((value) => isProbablyUrl(value) || /^@?[\w.-]{2,}$/.test(value));

const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  whatsapp: z
    .string()
    .trim()
    .min(7)
    .refine((value) => digitsOnly(value).length >= 7),
  cityId: z.string().min(1),
  socialUrl: socialLink,
});

type LeadValues = z.infer<typeof leadSchema>;

/** Public landing page where businesses request a listing. */
export function BusinessPage() {
  const { t } = useTranslation();
  const locale = useLocale();
  const { cities, city } = useCity();
  const [submitted, setSubmitted] = useState(false);

  const form = useForm<LeadValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      name: '',
      whatsapp: '',
      cityId: city?.id ?? 'city-cochabamba',
      socialUrl: '',
    },
  });

  const mutation = useMutation({
    mutationFn: (values: LeadValues) => api.createBusinessLead(values),
    onSuccess: () => setSubmitted(true),
  });

  const benefits = [
    { icon: Camera, text: t('business.why1') },
    { icon: BadgeCheck, text: t('business.why2') },
    { icon: MessageCircle, text: t('business.why3') },
  ];

  const steps = [t('business.how1'), t('business.how2'), t('business.how3')];

  return (
    <PublicLayout
      title={t('seo.businessTitle')}
      description={t('business.subtitle')}
      path="/for-businesses"
    >
      <div className="space-y-10">
        <header className="max-w-2xl space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Store className="size-3.5" aria-hidden="true" />
            QuePlan · Cochabamba
          </span>
          <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
            {t('business.title')}
          </h1>
          <p className="text-pretty text-base text-muted-foreground sm:text-lg">
            {t('business.subtitle')}
          </p>
        </header>

        <section aria-labelledby="benefits-title" className="space-y-3">
          <h2 id="benefits-title" className="text-lg font-semibold">
            {t('business.whyTitle')}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-3">
            {benefits.map(({ icon: Icon, text }) => (
              <li key={text} className="rounded-card border bg-card p-4 shadow-soft">
                <span className="mb-2 flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <p className="text-sm text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
          <p className="rounded-xl bg-secondary/60 p-3 text-xs text-muted-foreground">
            {t('business.ownerPhotos')}
          </p>
        </section>

        <section aria-labelledby="how-title" className="space-y-3">
          <h2 id="how-title" className="text-lg font-semibold">
            {t('business.howTitle')}
          </h2>
          <ol className="grid gap-2 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-2.5 rounded-xl border p-3 text-sm">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <span className="text-muted-foreground">{step}</span>
              </li>
            ))}
          </ol>
        </section>

        <Card className="mx-auto max-w-xl">
          <CardHeader>
            <CardTitle>{t('business.formTitle')}</CardTitle>
            <CardDescription>{t('business.formDescription')}</CardDescription>
          </CardHeader>
          <CardContent>
            {submitted ? (
              <div className="space-y-4 text-center" role="status">
                <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-success/15 text-success">
                  <CheckCircle2 className="size-6" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">{t('business.successTitle')}</h3>
                  <p className="text-sm text-muted-foreground">{t('business.successBody')}</p>
                </div>
                <Button asChild>
                  <Link to="/">
                    {t('business.backToApp')}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            ) : (
              <form
                className="space-y-4"
                noValidate
                onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="business-name">{t('business.name')}</Label>
                  <Input
                    id="business-name"
                    autoComplete="organization"
                    aria-invalid={Boolean(form.formState.errors.name)}
                    {...form.register('name')}
                  />
                  {form.formState.errors.name && (
                    <p className="text-xs text-destructive" role="alert">
                      {t('common.required')}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="business-whatsapp">{t('business.whatsapp')}</Label>
                  <Input
                    id="business-whatsapp"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+591 700 00000"
                    aria-invalid={Boolean(form.formState.errors.whatsapp)}
                    {...form.register('whatsapp')}
                  />
                  {form.formState.errors.whatsapp && (
                    <p className="text-xs text-destructive" role="alert">
                      {t('common.required')}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="business-city">{t('business.city')}</Label>
                  <Select
                    value={form.watch('cityId')}
                    onValueChange={(value) =>
                      form.setValue('cityId', value, { shouldValidate: true })
                    }
                  >
                    <SelectTrigger id="business-city">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {cities.map((entry) => (
                        <SelectItem key={entry.id} value={entry.id}>
                          {getLocalized(entry.name, locale)}
                          {!entry.isActive ? ` · ${t('city.comingSoon')}` : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{t('business.cityUnavailable')}</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="business-social">{t('business.socialUrl')}</Label>
                  <Input
                    id="business-social"
                    type="url"
                    inputMode="url"
                    placeholder="https://instagram.com/tunegocio"
                    aria-invalid={Boolean(form.formState.errors.socialUrl)}
                    {...form.register('socialUrl')}
                  />
                  {form.formState.errors.socialUrl && (
                    <p className="text-xs text-destructive" role="alert">
                      {t('common.required')}
                    </p>
                  )}
                </div>

                {mutation.isError && (
                  <p className="text-sm text-destructive" role="alert">
                    {t('business.error')}
                  </p>
                )}

                <Button type="submit" className="w-full" disabled={mutation.isPending}>
                  {mutation.isPending ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-4" aria-hidden="true" />
                  )}
                  {mutation.isPending ? t('business.submitting') : t('business.submit')}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  {t('business.privacyNote')}
                </p>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </PublicLayout>
  );
}
