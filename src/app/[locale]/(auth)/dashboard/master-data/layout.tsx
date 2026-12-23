import { setRequestLocale } from 'next-intl/server';

type MasterDataLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function MasterDataLayout(props: MasterDataLayoutProps) {
  const { locale } = await props.params;
  setRequestLocale(locale);
  return <>{props.children}</>;
}
