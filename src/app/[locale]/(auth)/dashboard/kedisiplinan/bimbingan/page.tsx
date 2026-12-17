import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { DisciplineCounselingView } from '@/components/kedisiplinan/pages/DisciplineCounselingView';
import { canManageDiscipline } from '@/libs/DashboardAccess';
import { requireDashboardRoles } from '@/libs/DashboardSession';

export type SubpageProps = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata(props: SubpageProps): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getTranslations({
    locale,
    namespace: 'DisciplinePage',
  });

  return {
    description: t('meta_description'),
    title: `Rekam Bimbingan Konseling BK - ${t('meta_title')}`,
  };
}

export default async function RekamBimbinganPage(props: SubpageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const roles = await requireDashboardRoles({ locale, page: 'kedisiplinan' });

  return <DisciplineCounselingView readOnly={!canManageDiscipline(roles)} />;
}
