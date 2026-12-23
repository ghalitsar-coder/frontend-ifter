import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { GuruDashboardWorkspace } from '@/components/dashboard/GuruDashboardWorkspace';
import { readBackendToken } from '@/libs/BackendSession';
import { requireDashboardRoles } from '@/libs/DashboardSession';
import { readDashboardProfile } from '@/libs/DashboardSession';

type GuruDashboardPageProps = {
  params: Promise<{ locale: string }>;
};

export const metadata: Metadata = {
  description: 'Ringkasan kelas perwalian, kehadiran, dan jadwal mengajar guru.',
  title: 'Dashboard Guru - Attendly',
};

export default async function GuruDashboardPage(props: GuruDashboardPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  await requireDashboardRoles({ locale, page: 'presensi' });
  const profile = await readDashboardProfile(await readBackendToken());
  return <GuruDashboardWorkspace displayName={profile?.name ?? 'Guru'} />;
}
