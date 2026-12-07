import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PresensiHistoriWorkspace } from '@/components/presensi/PresensiHistoriWorkspace';
import { readBackendToken } from '@/libs/BackendSession';
import { redirect } from '@/libs/I18nNavigation';

type DashboardPresensiHistoriPageProps = {
  params: Promise<{ locale: string }>;
};

/**
 * Page metadata for the teacher attendance history screen.
 *
 * @param props - Route params including locale.
 * @returns Localized title and description.
 */
export async function generateMetadata(
  props: DashboardPresensiHistoriPageProps,
): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({ locale, namespace: 'PresensiHistoriPage' });

  return {
    description: t('meta_description'),
    title: t('meta_title'),
  };
}

/**
 * Read-only monthly attendance history for teachers inside the dashboard shell.
 *
 * @param props - Route params including locale.
 * @returns Histori workspace, or a redirect to sign-in.
 */
export default async function DashboardPresensiHistoriPage(
  props: DashboardPresensiHistoriPageProps,
) {
  const { locale } = await props.params;
  setRequestLocale(locale);

  if ((await readBackendToken()) === undefined) {
    redirect({ href: '/sign-in', locale });
  }

  return <PresensiHistoriWorkspace />;
}
