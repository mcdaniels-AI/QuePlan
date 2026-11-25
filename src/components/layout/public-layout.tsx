import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Seo } from '@/components/common/seo';

interface PublicLayoutProps {
  children: ReactNode;
  title: string;
  description?: string;
  path: string;
  image?: string | null;
  noIndex?: boolean;
}

/** Minimal chrome for shareable/legal pages that must work logged out. */
export function PublicLayout({
  children,
  title,
  description,
  path,
  image,
  noIndex,
}: PublicLayoutProps) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Seo title={title} description={description} path={path} image={image} noIndex={noIndex} />
      <header className="border-b">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <Compass className="size-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-extrabold tracking-tight">QuePlan</span>
          </Link>
          <Button asChild variant="outline" size="sm">
            <Link to="/">{t('legal.backHome')}</Link>
          </Button>
        </div>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:py-12">{children}</main>
      <footer className="border-t py-6">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} QuePlan · Cochabamba, Bolivia</span>
          <div className="flex gap-4">
            <Link to="/privacy" className="py-1 hover:text-foreground">
              {t('profile.privacy')}
            </Link>
            <Link to="/terms" className="py-1 hover:text-foreground">
              {t('profile.terms')}
            </Link>
            <Link to="/cookies" className="py-1 hover:text-foreground">
              {t('profile.cookies')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
