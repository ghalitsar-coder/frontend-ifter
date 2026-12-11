import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CtaSection } from '@/components/landing/CtaSection';
import { FeaturesSection } from '@/components/landing/FeaturesSection';
import { GallerySection } from '@/components/landing/GallerySection';
import { HeroSection } from '@/components/landing/HeroSection';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { TestimonialsSection } from '@/components/landing/TestimonialsSection';
import { WorkflowSection } from '@/components/landing/WorkflowSection';
import { AttendlyHeader } from '@/components/presensi/AttendlyHeader';

type IndexPageProps = {
  params: Promise<{ locale: string }>;
};

export const metadata: Metadata = {
  title: 'Attendly — SD Islam Bakti Asih',
  description:
    'Catat kehadiran siswa dan guru dalam hitungan detik, validasi otomatis via QR atau daftar murid terpadu, serta rekapitulasi poin kedisiplinan dan integrasi Dapodik.',
};

export default async function IndexPage(props: IndexPageProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  const t = await getTranslations('SchoolPortalPage');

  return (
    <div
      className="attendly-landing min-h-screen bg-surface font-body-md text-on-surface antialiased"
      id="beranda"
      lang="id"
    >
      {/* Same token scope the portal header renders in, so landing and auth headers match exactly. */}
      <div className="attendly">
        <AttendlyHeader />
      </div>
      <main className="min-h-[calc(100vh-20rem)] w-full bg-surface pt-16">
        <div className="flex w-full flex-col overflow-hidden">
          <HeroSection
            schoolName={t('school_name')}
            signInLabel={t('sign_in')}
            featuresLabel={t('features')}
          />
          <FeaturesSection />
          <WorkflowSection />
          <GallerySection />
          <TestimonialsSection />
          <CtaSection
            title={t('school_access_title')}
            description={t('school_access_description')}
            signInLabel={t('sign_in')}
          />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
