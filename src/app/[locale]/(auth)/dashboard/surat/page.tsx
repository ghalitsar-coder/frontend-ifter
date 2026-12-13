import { setRequestLocale } from 'next-intl/server';
import { SchoolLetters } from '@/components/operations/SchoolLetters';
import { requireDashboardSession } from '@/libs/DashboardSession';

export default async function DashboardSchoolLettersPage(props: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const session = await requireDashboardSession({ locale, page: 'surat' });
  return (
    <SchoolLetters
      accountId={session.accountId}
      schoolId={session.schoolId}
      roles={session.roles}
    />
  );
}
