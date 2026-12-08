import { setRequestLocale } from 'next-intl/server';
import { StaffQrWorkspace } from '@/components/presensi/StaffQrWorkspace';
import { requireDashboardRoles } from '@/libs/DashboardSession';

type DashboardQrPageProps = {
  params: Promise<{ locale: string }>;
};

export default async function DashboardQrPage(props: DashboardQrPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);

  await requireDashboardRoles({ locale, page: 'qr' });

  return (
    <div className="attendly text-body-md text-on-surface">
      <StaffQrWorkspace />
    </div>
  );
}
