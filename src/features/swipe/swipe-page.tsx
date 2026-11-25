import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Compass, Keyboard, RotateCcw, SlidersHorizontal, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/common/seo';
import { EmptyState, ErrorState } from '@/components/common/states';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useDeck } from './use-deck';
import { SwipeActionBar, SwipeCard } from './swipe-card';
import { useDetail } from '@/features/item-detail/detail-context';
import { useItemBySlug } from '@/lib/api/hooks';
import { useFilters } from '@/hooks/use-filters';
import { useFiltersSheet } from '@/features/filters/filters-sheet-context';
import { readJson, writeJson } from '@/lib/api/local-store';
import { storageKeys } from '@/lib/env';
import type { UserActionKind } from '@/types';

/** The home screen: a full-height, keyboard-friendly deck of plans. */
export function SwipePage() {
  const { t } = useTranslation();
  const deck = useDeck();
  const { filters } = useFilters();
  const filtersSheet = useFiltersSheet();
  const detail = useDetail();
  const [searchParams, setSearchParams] = useSearchParams();
  const deepLinkSlug = searchParams.get('item');
  const deepLinkQuery = useItemBySlug(deepLinkSlug ?? undefined);
  const [hintOpen, setHintOpen] = useState(() => !readJson<boolean>(storageKeys.hintSeen, false));

  // Public pages link here as `/?item=<slug>`; open the card detail once loaded.
  useEffect(() => {
    if (!deepLinkSlug || deepLinkQuery.isLoading) return;
    if (deepLinkQuery.data) {
      detail.openDetail(deepLinkQuery.data);
    } else if (!deepLinkQuery.isError) {
      toast.error(t('publicItem.unavailable'));
    }
    const next = new URLSearchParams(searchParams);
    next.delete('item');
    setSearchParams(next, { replace: true });
  }, [
    deepLinkQuery.data,
    deepLinkQuery.isError,
    deepLinkQuery.isLoading,
    deepLinkSlug,
    detail,
    searchParams,
    setSearchParams,
    t,
  ]);

  const dismissHint = useCallback(() => {
    setHintOpen(false);
    writeJson(storageKeys.hintSeen, true);
  }, []);

  const handleAction = useCallback(
    async (action: UserActionKind, options?: { open?: boolean }) => {
      try {
        const item = await deck.act(action);
        if (!item) return;
        if (options?.open) detail.openDetail(item);
        if (action === 'skip') {
          toast(t('swipe.skipToast'), {
            action: {
              label: t('common.undo'),
              onClick: () => {
                void deck.undo().then((restored) => {
                  if (restored) toast.success(t('swipe.undoDone'));
                });
              },
            },
          });
        }
        if (action === 'save') toast.success(t('swipe.saveToast'));
      } catch {
        toast.error(t('errors.saveAction'));
      }
    },
    [deck, detail, t],
  );

  const handleUndo = useCallback(async () => {
    try {
      const item = await deck.undo();
      if (item) toast.success(t('swipe.undoDone'));
      else toast.info(t('swipe.undoEmpty'));
    } catch {
      toast.error(t('errors.generic'));
    }
  }, [deck, t]);

  const handleReset = useCallback(async () => {
    try {
      await deck.resetDeck();
      toast.success(t('swipe.resetDone'));
    } catch {
      toast.error(t('errors.generic'));
    }
  }, [deck, t]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (hintOpen || detail.isOpen || filtersSheet.isOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      switch (event.key) {
        case 'ArrowLeft':
          event.preventDefault();
          void handleAction('skip');
          break;
        case 'ArrowRight':
          event.preventDefault();
          void handleAction('like', { open: true });
          break;
        case 'ArrowUp':
          event.preventDefault();
          void handleAction('save');
          break;
        case 'z':
        case 'Z':
          event.preventDefault();
          void handleUndo();
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail.isOpen, filtersSheet.isOpen, handleAction, handleUndo, hintOpen]);

  const position = deck.total - deck.queue.length + 1;
  const showNoTypes = filters.types.length === 0;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col">
      <Seo title={t('seo.homeTitle')} description={t('seo.homeDescription')} path="/" />

      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            {t('app.tagline')}
          </p>
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{t('swipe.hintTitle')}</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="secondary" className="hidden sm:inline-flex">
            <Sparkles className="size-3" aria-hidden="true" />
            {t('swipe.keyboard')}
          </Badge>
          <Button
            variant="ghost"
            size="iconSm"
            onClick={() => setHintOpen(true)}
            aria-label={t('shortcuts.title')}
          >
            <Keyboard className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="relative h-[calc(100dvh-16rem)] min-h-[400px] max-h-[620px]">
        {showNoTypes ? (
          <EmptyState
            className="size-full"
            icon={<SlidersHorizontal className="size-6" aria-hidden="true" />}
            title={t('swipe.noTypesTitle')}
            description={t('swipe.noTypesBody')}
            action={<Button onClick={filtersSheet.open}>{t('swipe.openFilters')}</Button>}
          />
        ) : deck.isLoading ? (
          <DeckSkeleton label={t('swipe.loadingDeck')} />
        ) : deck.isError ? (
          <ErrorState
            className="size-full"
            title={t('swipe.errorDeck')}
            description={t('errors.deck')}
            onRetry={deck.refetch}
          />
        ) : deck.current ? (
          <div className="relative size-full">
            {deck.upNext && (
              <div
                className="absolute inset-x-3 top-2 h-full scale-[0.97] overflow-hidden rounded-card opacity-70"
                aria-hidden="true"
              >
                <SwipeCard
                  item={deck.upNext}
                  onLike={() => undefined}
                  onSkip={() => undefined}
                  onSave={() => undefined}
                  onOpen={() => undefined}
                  disabled
                  top={false}
                />
              </div>
            )}
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div
                key={deck.current.id}
                initial={{ opacity: 0, scale: 0.97, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="absolute inset-0"
              >
                <SwipeCard
                  item={deck.current}
                  onLike={() => void handleAction('like', { open: true })}
                  onSkip={() => void handleAction('skip')}
                  onSave={() => void handleAction('save')}
                  onOpen={() => detail.openDetail(deck.current as NonNullable<typeof deck.current>)}
                  disabled={deck.isActing}
                  position={position}
                  total={deck.total}
                />
              </motion.div>
            </AnimatePresence>
          </div>
        ) : (
          <EmptyState
            className="size-full"
            icon={<Compass className="size-6" aria-hidden="true" />}
            title={t('swipe.emptyTitle')}
            description={t('swipe.emptyBody')}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={filtersSheet.open}>{t('swipe.widenFilters')}</Button>
                <Button variant="outline" onClick={() => void handleReset()}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  {t('swipe.resetDeck')}
                </Button>
              </div>
            }
          />
        )}
      </div>

      <div className="mt-4 space-y-2">
        <SwipeActionBar
          onSkip={() => void handleAction('skip')}
          onLike={() => void handleAction('like', { open: true })}
          onSave={() => void handleAction('save')}
          onUndo={() => void handleUndo()}
          canUndo={deck.canUndo}
          disabled={!deck.current || deck.isActing}
        />
        <div className="flex items-center justify-center gap-3 text-xs text-muted-foreground">
          <span className="hidden sm:inline">{t('swipe.keyboard')}</span>
          <Link to="/map" className="py-1 font-medium text-primary hover:underline">
            {t('nav.map')}
          </Link>
          <Link to="/saved" className="py-1 font-medium text-primary hover:underline">
            {t('nav.saved')}
          </Link>
        </div>
      </div>

      <Dialog open={hintOpen} onOpenChange={(open) => (open ? setHintOpen(true) : dismissHint())}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('swipe.hintTitle')}</DialogTitle>
            <DialogDescription>{t('swipe.hintBody')}</DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2">
              <span>{t('swipe.skip')}</span>
              <kbd className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs">←</kbd>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2">
              <span>{t('swipe.like')}</span>
              <kbd className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs">→</kbd>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2">
              <span>{t('swipe.save')}</span>
              <kbd className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs">↑</kbd>
            </li>
            <li className="flex items-center justify-between gap-3 rounded-xl bg-secondary/60 px-3 py-2">
              <span>{t('swipe.undo')}</span>
              <kbd className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs">Z</kbd>
            </li>
          </ul>
          <DialogFooter>
            <Button onClick={dismissHint}>{t('swipe.gotIt')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DeckSkeleton({ label }: { label: string }) {
  return (
    <div className="relative size-full overflow-hidden rounded-card border bg-card shadow-card">
      <Skeleton className="size-full rounded-none" />
      <div className="absolute inset-x-0 bottom-0 space-y-3 bg-gradient-to-t from-black/70 to-transparent p-5">
        <Skeleton className="h-4 w-24 bg-white/30" />
        <Skeleton className="h-7 w-3/4 bg-white/40" />
        <Skeleton className="h-4 w-full bg-white/25" />
        <Skeleton className="h-4 w-2/3 bg-white/25" />
      </div>
      <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm font-medium text-muted-foreground">
        {label}
      </p>
    </div>
  );
}
