import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, Database, FileUp, Flag, Inbox, ShieldCheck, Store } from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/common/seo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/auth-context';
import { isCloudMode } from '@/lib/api';
import { AdminItemsTab } from './items-tab';
import { AdminReportsTab } from './reports-tab';
import { AdminCandidatesTab } from './candidates-tab';
import { AdminImportTab } from './import-tab';
import { AdminAnalyticsTab } from './analytics-tab';
import { AdminSourcesTab } from './sources-tab';

const tabs = [
  { value: 'items', label: 'admin.tabs.items', icon: Store },
  { value: 'reports', label: 'admin.tabs.reports', icon: Flag },
  { value: 'candidates', label: 'admin.tabs.candidates', icon: Inbox },
  { value: 'import', label: 'admin.tabs.import', icon: FileUp },
  { value: 'analytics', label: 'admin.tabs.analytics', icon: BarChart3 },
  { value: 'sources', label: 'admin.tabs.sources', icon: Database },
] as const;

/** Admin console, gated by the admin/editor role. */
export function AdminPage() {
  const { t } = useTranslation();
  const { isAdmin, isFullAdmin, loading, signInDemo, user } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const [tab, setTab] = useState<string>('items');

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-11 w-full max-w-2xl rounded-full" />
        <Skeleton className="h-64 w-full rounded-card" />
      </div>
    );
  }

  if (!isAdmin) {
    const handleDemoSignIn = async (role: 'editor' | 'admin') => {
      setSigningIn(true);
      try {
        await signInDemo(role);
        toast.success(t(role === 'admin' ? 'admin.signInAdmin' : 'admin.signInEditor'));
      } catch {
        toast.error(t('errors.generic'));
      } finally {
        setSigningIn(false);
      }
    };

    return (
      <div className="mx-auto max-w-lg space-y-4">
        <Seo title={t('admin.title')} path="/admin" noIndex />
        <Card>
          <CardHeader>
            <span className="mb-1 flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </span>
            <CardTitle>{t('admin.signInTitle')}</CardTitle>
            <CardDescription>{t('admin.signInBody')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!isCloudMode() && (
              <div className="space-y-2">
                <Button
                  className="w-full"
                  onClick={() => void handleDemoSignIn('admin')}
                  disabled={signingIn}
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  {t('admin.signInAdmin')}
                </Button>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => void handleDemoSignIn('editor')}
                  disabled={signingIn}
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  {t('admin.signInEditor')}
                </Button>
              </div>
            )}
            {user && <p className="text-center text-xs text-muted-foreground">{user.email}</p>}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Seo title={t('admin.title')} path="/admin" noIndex />
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">{t('admin.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('admin.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          {!isCloudMode() && <Badge variant="warning">demo</Badge>}
          <Badge variant="secondary">{user?.role}</Badge>
        </div>
      </header>

      {isAdmin && !isFullAdmin && (
        <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-xs text-muted-foreground">
          {t('admin.editorRights')}
        </p>
      )}

      {!isCloudMode() && (
        <p className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning-foreground">
          {t('admin.demoBanner')}
        </p>
      )}

      <Tabs value={tab} onValueChange={setTab} className="space-y-2">
        <div className="overflow-x-auto pb-1">
          <TabsList className="w-max">
            {tabs.map(({ value, label, icon: Icon }) => (
              <TabsTrigger key={value} value={value} className="gap-1.5">
                <Icon className="size-3.5" aria-hidden="true" />
                {t(label)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="items">
          <AdminItemsTab />
        </TabsContent>
        <TabsContent value="reports">
          <AdminReportsTab />
        </TabsContent>
        <TabsContent value="candidates">
          <AdminCandidatesTab />
        </TabsContent>
        <TabsContent value="import">
          <AdminImportTab />
        </TabsContent>
        <TabsContent value="analytics">
          <AdminAnalyticsTab />
        </TabsContent>
        <TabsContent value="sources">
          <AdminSourcesTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
