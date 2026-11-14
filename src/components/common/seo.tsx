import { Helmet } from 'react-helmet-async';
import { env, getSiteUrl } from '@/lib/env';
import { useLocale } from '@/features/i18n/use-locale';

interface SeoProps {
  title: string;
  description?: string;
  image?: string | null;
  path?: string;
  type?: 'website' | 'article';
  noIndex?: boolean;
}

/** Per-route document metadata with Open Graph/Twitter cards and canonical URL. */
export function Seo({ title, description, image, path, type = 'website', noIndex }: SeoProps) {
  const locale = useLocale();
  const site = getSiteUrl();
  const url = `${site}${path ?? '/'}`;
  const ogImage = image?.startsWith('http') ? image : `${site}${image ?? '/og-default.svg'}`;
  const desc =
    description ??
    (locale === 'es'
      ? 'Descubre comida, lugares y eventos en Cochabamba con un swipe.'
      : 'Discover food, places and events in Cochabamba with a swipe.');

  return (
    <Helmet>
      <html lang={locale} />
      <title>{title}</title>
      <meta name="description" content={desc} />
      {noIndex && <meta name="robots" content="noindex,nofollow" />}
      <link rel="canonical" href={url} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:locale" content={locale === 'es' ? 'es_BO' : 'en_US'} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="application-name" content="QuePlan" />
      <meta name="support-email" content={env.supportEmail} />
    </Helmet>
  );
}
