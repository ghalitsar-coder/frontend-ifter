import { setRequestLocale } from 'next-intl/server';
import { MasterDataTabs } from '@/components/master-data/MasterDataTabs';

type MasterDataLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function MasterDataLayout(props: MasterDataLayoutProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  return (
    <>
      <MasterDataTabs />
      {props.children}
    </>
  );
}
