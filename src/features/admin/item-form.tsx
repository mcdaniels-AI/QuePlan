import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import i18n from '@/features/i18n';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Loader2, Plus, Save, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SafeImage } from '@/components/common/safe-image';
import { useCategories, useSaveItem } from '@/lib/api/hooks';
import { api } from '@/lib/api';
import type { ItemInput } from '@/lib/api/types';
import { useLocale } from '@/features/i18n/use-locale';
import { getLocalized, isProbablyUrl } from '@/lib/utils';
import { itemStatuses, itemTypes, type Item, type ItemStatus, type ItemType } from '@/types';

const numberOrEmpty = z
  .string()
  .trim()
  .refine((value) => value === '' || (Number.isFinite(Number(value)) && Number(value) >= 0));

const requiredNumber = z
  .string()
  .trim()
  .refine((value) => value !== '' && Number.isFinite(Number(value)));

const urlOrEmpty = z
  .string()
  .trim()
  .refine((value) => value === '' || isProbablyUrl(value));

const itemFormSchema = z
  .object({
    type: z.enum(itemTypes),
    nameEs: z.string().trim().min(1),
    nameEn: z.string().trim().optional(),
    descriptionEs: z.string().trim().min(1),
    descriptionEn: z.string().trim().optional(),
    slug: z.string().trim().optional(),
    categoryId: z.string().optional(),
    address: z.string().trim().optional(),
    lat: requiredNumber,
    lng: requiredNumber,
    phone: z.string().trim().optional(),
    whatsapp: z.string().trim().optional(),
    website: urlOrEmpty,
    instagram: z.string().trim().optional(),
    facebook: z.string().trim().optional(),
    tiktok: z.string().trim().optional(),
    priceMin: numberOrEmpty,
    priceMax: numberOrEmpty,
    isFree: z.boolean(),
    status: z.enum(itemStatuses),
    sourceName: z.string().trim().optional(),
    sourceUrl: urlOrEmpty,
    isPaid: z.boolean(),
    entryPrice: numberOrEmpty,
    startsAt: z.string().optional(),
    endsAt: z.string().optional(),
    venueName: z.string().trim().optional(),
    organizer: z.string().trim().optional(),
    ticketUrl: urlOrEmpty,
    dishesText: z.string().optional(),
  })
  .superRefine((value, context) => {
    if (value.priceMin != null && value.priceMax != null && value.priceMin > value.priceMax) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['priceMax'],
        message: i18n.t('admin.form.priceRangeError'),
      });
    }
    for (const field of ['startsAt', 'endsAt'] as const) {
      const raw = value[field];
      if (raw && Number.isNaN(Date.parse(raw))) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          path: [field],
          message: i18n.t('admin.form.invalidDate'),
        });
      }
    }
  });

type FormValues = z.infer<typeof itemFormSchema>;

interface ImageDraft {
  url: string;
  alt?: string;
}

function toLocalDateTime(iso: string | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

function toFormValues(
  item: Item | null,
  city: { lat: number; lng: number } | undefined,
): FormValues {
  if (!item) {
    return {
      type: 'food',
      nameEs: '',
      nameEn: '',
      descriptionEs: '',
      descriptionEn: '',
      slug: '',
      categoryId: '',
      address: '',
      lat: city ? String(city.lat) : '',
      lng: city ? String(city.lng) : '',
      phone: '',
      whatsapp: '',
      website: '',
      instagram: '',
      facebook: '',
      tiktok: '',
      priceMin: '',
      priceMax: '',
      isFree: false,
      status: 'draft',
      sourceName: '',
      sourceUrl: '',
      isPaid: false,
      entryPrice: '',
      startsAt: '',
      endsAt: '',
      venueName: '',
      organizer: '',
      ticketUrl: '',
      dishesText: '',
    };
  }

  return {
    type: item.type,
    nameEs: item.name.es,
    nameEn: item.name.en ?? '',
    descriptionEs: item.description.es,
    descriptionEn: item.description.en ?? '',
    slug: item.slug,
    categoryId: item.categoryIds[0] ?? '',
    address: item.address ?? '',
    lat: String(item.lat),
    lng: String(item.lng),
    phone: item.phone ?? '',
    whatsapp: item.whatsapp ?? '',
    website: item.website ?? '',
    instagram: item.instagram ?? '',
    facebook: item.facebook ?? '',
    tiktok: item.tiktok ?? '',
    priceMin: item.priceMin != null ? String(item.priceMin) : '',
    priceMax: item.priceMax != null ? String(item.priceMax) : '',
    isFree: item.isFree,
    status: item.status,
    sourceName: item.sourceName ?? '',
    sourceUrl: item.sourceUrl ?? '',
    isPaid: item.placeDetails?.isPaid ?? false,
    entryPrice: item.placeDetails?.entryPrice != null ? String(item.placeDetails.entryPrice) : '',
    startsAt: toLocalDateTime(item.eventDetails?.startsAt),
    endsAt: toLocalDateTime(item.eventDetails?.endsAt ?? undefined),
    venueName: item.eventDetails?.venueName ?? '',
    organizer: item.eventDetails?.organizer ?? '',
    ticketUrl: item.eventDetails?.ticketUrl ?? '',
    dishesText: (item.foodDetails?.dishes ?? [])
      .map((dish) => `${dish.name.es} | ${dish.price}`)
      .join('\n'),
  };
}

interface ItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: Item | null;
  city: { lat: number; lng: number } | undefined;
}

/** Create/edit dialog for a single item. Covers the MVP admin field set. */
export function ItemFormDialog({ open, onOpenChange, item, city }: ItemFormDialogProps) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { data: categories = [] } = useCategories();
  const saveItem = useSaveItem();
  const [images, setImages] = useState<ImageDraft[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: toFormValues(item, city),
  });

  const type = form.watch('type');

  useEffect(() => {
    if (!open) return;
    form.reset(toFormValues(item, city));
    setImages(item ? item.images.map((image) => ({ url: image.url, alt: image.alt })) : []);
    setImageUrl('');
  }, [open, item, city, form]);

  const typeCategories = categories.filter((category) => category.type === type);

  const addImageUrl = () => {
    const value = imageUrl.trim();
    if (!value) return;
    if (!isProbablyUrl(value)) {
      toast.error(t('admin.form.imageError'));
      return;
    }
    setImages((current) => [...current, { url: value, alt: form.getValues('nameEs') }]);
    setImageUrl('');
  };

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await api.uploadImage(file);
      setImages((current) => [...current, { url: uploaded.url, alt: form.getValues('nameEs') }]);
      toast.success(t('common.success'));
    } catch {
      toast.error(t('admin.form.imageError'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onSubmit = form.handleSubmit(async (values) => {
    if (values.type === 'event' && !values.startsAt) {
      form.setError('startsAt', { type: 'required' });
      return;
    }

    const input: ItemInput = {
      id: item?.id,
      type: values.type,
      nameEs: values.nameEs,
      nameEn: values.nameEn || undefined,
      descriptionEs: values.descriptionEs,
      descriptionEn: values.descriptionEn || undefined,
      slug: values.slug || undefined,
      categoryIds: values.categoryId ? [values.categoryId] : [],
      address: values.address || undefined,
      lat: Number(values.lat),
      lng: Number(values.lng),
      phone: values.phone || undefined,
      whatsapp: values.whatsapp || undefined,
      website: values.website || undefined,
      instagram: values.instagram || undefined,
      facebook: values.facebook || undefined,
      tiktok: values.tiktok || undefined,
      priceMin: values.priceMin ? Number(values.priceMin) : null,
      priceMax: values.priceMax ? Number(values.priceMax) : null,
      isFree: values.isFree,
      status: values.status,
      sourceName: values.sourceName || undefined,
      sourceUrl: values.sourceUrl || undefined,
      images,
      startsAt: values.startsAt || undefined,
      endsAt: values.endsAt || undefined,
      venueName: values.venueName || undefined,
      organizer: values.organizer || undefined,
      ticketUrl: values.ticketUrl || undefined,
      isPaid: values.isPaid,
      entryPrice: values.entryPrice ? Number(values.entryPrice) : undefined,
      dishesText: values.dishesText,
    };

    try {
      await saveItem.mutateAsync(input);
      toast.success(t('admin.saved'));
      onOpenChange(false);
    } catch {
      toast.error(t('admin.saveError'));
    }
  });

  const errorText = t('admin.form.validationError');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{item ? t('admin.editItem') : t('admin.newItem')}</DialogTitle>
          <DialogDescription>{t('admin.form.englishFallback')}</DialogDescription>
        </DialogHeader>

        <form className="space-y-5" noValidate onSubmit={onSubmit}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-type">{t('admin.form.type')}</Label>
              <Select
                value={type}
                onValueChange={(value) => {
                  form.setValue('type', value as ItemType);
                  form.setValue('categoryId', '');
                }}
              >
                <SelectTrigger id="item-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {itemTypes.map((option) => (
                    <SelectItem key={option} value={option}>
                      {t(`types.${option}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="item-status">{t('admin.form.status')}</Label>
              <Select
                value={form.watch('status')}
                onValueChange={(value) => form.setValue('status', value as ItemStatus)}
              >
                <SelectTrigger id="item-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {itemStatuses.map((option) => (
                    <SelectItem key={option} value={option}>
                      {t(`admin.statuses.${option}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-name-es">{t('admin.form.nameEs')}</Label>
              <Input
                id="item-name-es"
                aria-invalid={Boolean(form.formState.errors.nameEs)}
                {...form.register('nameEs')}
              />
              {form.formState.errors.nameEs && (
                <p className="text-xs text-destructive" role="alert">
                  {errorText}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-name-en">{t('admin.form.nameEn')}</Label>
              <Input id="item-name-en" {...form.register('nameEn')} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-description-es">{t('admin.form.descriptionEs')}</Label>
            <Textarea
              id="item-description-es"
              rows={3}
              aria-invalid={Boolean(form.formState.errors.descriptionEs)}
              {...form.register('descriptionEs')}
            />
            {form.formState.errors.descriptionEs && (
              <p className="text-xs text-destructive" role="alert">
                {errorText}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-description-en">{t('admin.form.descriptionEn')}</Label>
            <Textarea id="item-description-en" rows={2} {...form.register('descriptionEn')} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-category">{t('admin.form.category')}</Label>
              <Select
                value={form.watch('categoryId') || 'none'}
                onValueChange={(value) =>
                  form.setValue('categoryId', value === 'none' ? '' : value)
                }
              >
                <SelectTrigger id="item-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t('common.none')}</SelectItem>
                  {typeCategories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {getLocalized(category.name, locale)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-slug">{t('admin.form.slug')}</Label>
              <Input id="item-slug" {...form.register('slug')} />
              <p className="text-xs text-muted-foreground">{t('admin.form.slugHint')}</p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-address">{t('admin.form.address')}</Label>
            <Input id="item-address" {...form.register('address')} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-lat">{t('admin.form.lat')}</Label>
              <Input
                id="item-lat"
                inputMode="decimal"
                aria-invalid={Boolean(form.formState.errors.lat)}
                {...form.register('lat')}
              />
              {form.formState.errors.lat && (
                <p className="text-xs text-destructive" role="alert">
                  {errorText}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-lng">{t('admin.form.lng')}</Label>
              <Input
                id="item-lng"
                inputMode="decimal"
                aria-invalid={Boolean(form.formState.errors.lng)}
                {...form.register('lng')}
              />
              {form.formState.errors.lng && (
                <p className="text-xs text-destructive" role="alert">
                  {errorText}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-phone">{t('admin.form.phone')}</Label>
              <Input id="item-phone" type="tel" {...form.register('phone')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-whatsapp">{t('admin.form.whatsapp')}</Label>
              <Input id="item-whatsapp" type="tel" {...form.register('whatsapp')} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-website">{t('admin.form.website')}</Label>
              <Input id="item-website" inputMode="url" {...form.register('website')} />
              {form.formState.errors.website && (
                <p className="text-xs text-destructive" role="alert">
                  {errorText}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-instagram">{t('admin.form.instagram')}</Label>
              <Input id="item-instagram" {...form.register('instagram')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-facebook">{t('admin.form.facebook')}</Label>
              <Input id="item-facebook" {...form.register('facebook')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-tiktok">{t('admin.form.tiktok')}</Label>
              <Input id="item-tiktok" {...form.register('tiktok')} />
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="item-free">{t('admin.form.isFree')}</Label>
              <Switch
                id="item-free"
                checked={form.watch('isFree')}
                onCheckedChange={(checked) => form.setValue('isFree', checked)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="item-price-min">{t('admin.form.priceMin')}</Label>
                <Input id="item-price-min" inputMode="numeric" {...form.register('priceMin')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-price-max">{t('admin.form.priceMax')}</Label>
                <Input id="item-price-max" inputMode="numeric" {...form.register('priceMax')} />
              </div>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {t('admin.form.images')}
              </h3>
              <span className="text-xs text-muted-foreground">{images.length}</span>
            </div>

            {images.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('admin.form.noImages')}</p>
            ) : (
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {images.map((image, index) => (
                  <li key={`${image.url}-${index}`} className="group relative">
                    <SafeImage
                      src={image.url}
                      alt={image.alt ?? t('admin.form.imageAlt')}
                      wrapperClassName="aspect-square rounded-xl"
                      fallbackLabel={t('admin.form.imageAlt')}
                    />
                    <button
                      type="button"
                      onClick={() => setImages((current) => current.filter((_, i) => i !== index))}
                      className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white opacity-90 transition-opacity hover:opacity-100"
                      aria-label={t('admin.form.removeImage')}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                    {index === 0 && (
                      <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {t('detail.photos')}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <Input
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                placeholder={t('admin.form.imageUrl')}
                aria-label={t('admin.form.imageUrl')}
                inputMode="url"
              />
              <Button type="button" variant="outline" onClick={addImageUrl}>
                <Plus className="size-4" aria-hidden="true" />
                {t('admin.form.addImage')}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                id="item-image-file"
                onChange={(event) => void handleUpload(event.target.files?.[0])}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-4" aria-hidden="true" />
                )}
                {uploading ? t('admin.form.uploading') : t('admin.form.uploadImage')}
              </Button>
              <p className="text-xs text-muted-foreground">{t('admin.form.uploadHint')}</p>
            </div>
          </div>

          {type === 'food' && (
            <>
              <Separator />
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold">{t('admin.form.foodFields')}</h3>
                <Label htmlFor="item-dishes">{t('admin.form.dishes')}</Label>
                <Textarea
                  id="item-dishes"
                  rows={4}
                  placeholder={t('admin.form.dishesHint')}
                  {...form.register('dishesText')}
                />
              </div>
            </>
          )}

          {type === 'place' && (
            <>
              <Separator />
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">{t('admin.form.placeFields')}</h3>
                <div className="flex items-center justify-between gap-3">
                  <Label htmlFor="item-paid">{t('admin.form.isPaid')}</Label>
                  <Switch
                    id="item-paid"
                    checked={form.watch('isPaid')}
                    onCheckedChange={(checked) => form.setValue('isPaid', checked)}
                  />
                </div>
                {form.watch('isPaid') && (
                  <div className="space-y-1.5">
                    <Label htmlFor="item-entry-price">{t('admin.form.entryPrice')}</Label>
                    <Input
                      id="item-entry-price"
                      inputMode="numeric"
                      {...form.register('entryPrice')}
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {type === 'event' && (
            <>
              <Separator />
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">{t('admin.form.eventFields')}</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="item-starts">{t('admin.form.startsAt')}</Label>
                    <Input
                      id="item-starts"
                      type="datetime-local"
                      aria-invalid={Boolean(form.formState.errors.startsAt)}
                      {...form.register('startsAt')}
                    />
                    {form.formState.errors.startsAt && (
                      <p className="text-xs text-destructive" role="alert">
                        {errorText}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="item-ends">{t('admin.form.endsAt')}</Label>
                    <Input id="item-ends" type="datetime-local" {...form.register('endsAt')} />
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="item-venue">{t('admin.form.venueName')}</Label>
                    <Input id="item-venue" {...form.register('venueName')} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="item-organizer">{t('admin.form.organizer')}</Label>
                    <Input id="item-organizer" {...form.register('organizer')} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="item-ticket-url">{t('admin.form.ticketUrl')}</Label>
                  <Input id="item-ticket-url" inputMode="url" {...form.register('ticketUrl')} />
                  {form.formState.errors.ticketUrl && (
                    <p className="text-xs text-destructive" role="alert">
                      {errorText}
                    </p>
                  )}
                </div>
              </div>
            </>
          )}

          <Separator />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-source-name">{t('admin.form.sourceName')}</Label>
              <Input id="item-source-name" {...form.register('sourceName')} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-source-url">{t('admin.form.sourceUrl')}</Label>
              <Input id="item-source-url" inputMode="url" {...form.register('sourceUrl')} />
              {form.formState.errors.sourceUrl && (
                <p className="text-xs text-destructive" role="alert">
                  {errorText}
                </p>
              )}
            </div>
          </div>

          {form.formState.errors.root && (
            <p className="text-sm text-destructive" role="alert">
              {t('admin.form.validationError')}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={saveItem.isPending || uploading}>
              {saveItem.isPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              <Save className="size-4" aria-hidden="true" />
              {t('admin.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
