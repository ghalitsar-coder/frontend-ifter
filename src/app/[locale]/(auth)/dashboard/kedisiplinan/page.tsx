import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DisciplineManager } from '@/components/kedisiplinan/DisciplineManager';
import { canManageDiscipline } from '@/libs/DashboardAccess';
import { requireDashboardRoles } from '@/libs/DashboardSession';

export type DisciplinePageProps = {
  params: Promise<{ locale: string }>;
};

/**
 * Generate metadata for discipline and student points management page.
 *
 * @param props - Page route params.
 * @returns Metadata object.
 */
export async function generateMetadata(props: DisciplinePageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({
    locale,
    namespace: 'DisciplinePage',
  });

  return {
    description: t('meta_description'),
    title: t('meta_title'),
  };
}

/**
 * Student discipline and points monitoring page.
 *
 * @param props - Route params including locale.
 * @returns Rendered discipline page.
 */
export default async function DisciplinePage(props: DisciplinePageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const roles = await requireDashboardRoles({ locale, page: 'kedisiplinan' });

  return <DisciplineManager readOnly={!canManageDiscipline(roles)} />;
}
