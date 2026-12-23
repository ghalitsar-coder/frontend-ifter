import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { ProfileSettingsWorkspace } from '@/components/dashboard/ProfileSettingsWorkspace';
import { readBackendToken } from '@/libs/BackendSession';
import { decodeBackendToken } from '@/libs/DashboardAccess';
import { readDashboardProfile, requireDashboardSession } from '@/libs/DashboardSession';

type ProfilePageProps = {
  params: Promise<{ locale: string }>;
};

export const metadata: Metadata = {
  description: 'Profil pengguna dan pengaturan keamanan akun Attendly.',
  title: 'Profil & Pengaturan Akun - Attendly',
};

export default async function ProfilePage(props: ProfilePageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const session = await requireDashboardSession({ locale, page: 'profil' });
  const profile = await readDashboardProfile(await readBackendToken());
  const decoded = decodeBackendToken(await readBackendToken());
  return (
    <ProfileSettingsWorkspace
      profile={profile}
      roles={decoded?.roles ?? session.roles}
    />
  );
}
