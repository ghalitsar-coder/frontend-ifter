'use client';

import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { MaterialIcon } from '@/components/landing/MaterialIcon';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useIsMobile } from '@/hooks/use-mobile';
import type { DashboardProfile } from '@/libs/DashboardSession';
import { Link, usePathname } from '@/libs/I18nNavigation';
import { getHomeroomStudents } from '@/services/presensiApi';
import { listStudentRecaps } from '@/services/recapApi';
import { schoolDate, summarizeHomeroomRecaps } from './guruDashboardData';
import { roleConfigs } from './navigation';
import type { DashboardRole, NavBadgeTone, NavItem, RoleCallout } from './navigation';
import { ProfileMenu } from './ProfileMenu';

const badgeToneClassName: Record<NavBadgeTone, string> = {
  amber: 'bg-amber-gold text-pine-deep',
  sick: 'bg-status-sick text-pine-deep',
  permission: 'bg-status-permission text-pine-deep',
  error: 'bg-error text-on-primary',
  pine: 'bg-pine-deep text-amber-gold',
  muted: 'bg-tertiary-container text-primary-fixed-dim',
  surface: 'bg-amber-surface text-amber-dark',
  present: 'bg-status-present text-pine-deep',
};

const NavItemMeta = (props: { item: NavItem }) => {
  if (props.item.badge !== undefined) {
    return (
      <span
        className={`shrink-0 px-1.5 py-0.5 text-[10px] font-bold ${
          props.item.badge.box ? 'rounded' : 'rounded-full'
        } ${badgeToneClassName[props.item.badge.tone]}`}
      >
        {props.item.badge.label}
      </span>
    );
  }
  if (props.item.dot !== undefined) {
    return (
      <span
        className={`size-2 shrink-0 rounded-full ${
          props.item.dot === 'amber' ? 'bg-amber-gold' : 'bg-status-absent'
        }`}
      />
    );
  }
  if (props.item.children !== undefined) {
    return (
      <MaterialIcon
        className="shrink-0 text-[16px] text-primary-fixed-dim/60 transition-transform group-open/draft:rotate-90"
        name="chevron_right"
      />
    );
  }
  return props.item.arrow ? (
    <MaterialIcon
      className="shrink-0 text-[16px] text-primary-fixed-dim/60"
      name="arrow_forward_ios"
    />
  ) : null;
};

const NavItemRow = (props: {
  item: NavItem;
  href?: string;
  active: boolean;
  collapsed: boolean;
  activeClassName: string;
  activeIconClassName: string;
  onNavigate?: () => void;
  isChildActive?: (href: string) => boolean;
}) => {
  const t = useTranslations('StaffQrScanPage');
  const letters = useTranslations('SchoolLettersPage');
  const labels = {
    nav_teacher_attendance: t('nav_teacher_attendance'),
    nav_staff_attendance: t('nav_staff_attendance'),
    nav_student_daily_attendance: t('nav_student_daily_attendance'),
    nav_master_data: t('nav_master_data'),
    nav_master_students: t('nav_master_students'),
    nav_master_staff: t('nav_master_staff'),
    nav_master_subjects: t('nav_master_subjects'),
    nav_student_letters: letters('nav_title'),
  };
  const label = props.item.labelKey === undefined ? props.item.label : labels[props.item.labelKey];
  const rowClassName = `flex items-center rounded-xl py-2 font-label-md text-label-md transition-colors active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-amber-gold/60 focus-visible:outline-none ${
    props.collapsed ? 'justify-center px-0' : 'justify-between px-3'
  } ${
    props.active
      ? props.activeClassName
      : 'text-primary-fixed-dim hover:bg-pine-hover hover:text-on-primary'
  }`;

  const content = (
    <>
      <div className="flex items-center gap-2.5 truncate">
        <MaterialIcon
          className={`shrink-0 text-[18px] ${props.active ? props.activeIconClassName : ''}`}
          name={props.item.icon}
        />
        {props.collapsed ? null : <span className="truncate">{label}</span>}
      </div>
      {props.collapsed ? null : <NavItemMeta item={props.item} />}
    </>
  );

  const link =
    props.href === undefined ? (
      <span className={rowClassName} title={props.collapsed ? label : undefined}>
        {content}
      </span>
    ) : (
      <Link
        aria-current={props.active ? 'page' : undefined}
        aria-label={label}
        className={rowClassName}
        href={props.href}
        onClick={props.onNavigate}
        title={props.collapsed ? label : undefined}
      >
        {content}
      </Link>
    );

  if (props.collapsed) {
    if (props.href === undefined) {
      return link;
    }
    return (
      <Tooltip>
        <TooltipTrigger render={link} />
        <TooltipContent side="right">{label}</TooltipContent>
      </Tooltip>
    );
  }

  if (props.item.children === undefined || props.item.children.length === 0) {
    return link;
  }

  // Any child page is also the section page, so the group opens by default: the sidebar shows the
  // whole draft workspace without an extra click.
  return (
    <details className="group/draft" open>
      <summary
        className={`${rowClassName} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
      >
        {content}
      </summary>
      <div className="mt-0.5 ml-3 border-l border-pine-hover pl-2">
        {props.item.children.map((child) => (
          <NavItemRow
            active={props.isChildActive?.(child.href) ?? false}
            activeClassName={props.activeClassName}
            activeIconClassName={props.activeIconClassName}
            collapsed={false}
            href={child.href}
            item={child}
            key={child.href}
            onNavigate={props.onNavigate}
          />
        ))}
      </div>
    </details>
  );
};

const pathOf = (href: string) => href.split('?')[0] ?? href;

const Callout = (props: { callout: RoleCallout }) => (
  <div className="flex flex-col gap-1 rounded-xl bg-pine-hover p-3 text-on-primary">
    <div className="flex items-center gap-1.5 text-amber-gold">
      <MaterialIcon className="text-[16px]" name="info" />
      <span className="font-eyebrow text-[11px] tracking-wider uppercase">
        {props.callout.title}
      </span>
    </div>
    <p className="font-caption text-[11px] leading-snug text-primary-fixed-dim">
      {props.callout.text}
    </p>
  </div>
);

function sidebarLayout(effectiveCollapsed: boolean, isMobile: boolean, drawerOpen: boolean) {
  const asideWidth = effectiveCollapsed ? 'w-20' : 'w-72';
  const asideSlide = isMobile && !drawerOpen ? '-translate-x-full' : 'translate-x-0';
  const desktopPad = effectiveCollapsed ? 'pl-20' : 'pl-72';
  const desktopInset = effectiveCollapsed ? 'left-20' : 'left-72';
  const contentPad = isMobile ? 'pl-0' : desktopPad;
  const headerInset = isMobile ? 'left-0' : desktopInset;

  return { asideWidth, asideSlide, contentPad, headerInset };
}

export const DashboardShell = (props: {
  children: React.ReactNode;
  role: DashboardRole;
  profile: DashboardProfile | null;
}) => {
  const searchParams = useSearchParams();
  const baseConfig = roleConfigs[props.role];
  const t = useTranslations('DashboardLayout');
  const { profile } = props;
  const date = schoolDate(profile?.time_zone);
  const homeroom = useQuery({
    queryKey: ['homeroom-students'],
    queryFn: getHomeroomStudents,
    enabled: props.role === 'guru',
    retry: false,
  });
  const recaps = useQuery({
    queryKey: ['guru-recap', date.month, date.year],
    queryFn: async () => await listStudentRecaps(date.month, date.year),
    enabled: props.role === 'guru',
    retry: false,
  });
  const className = props.role === 'guru' ? homeroom.data?.[0]?.nama_kelas : undefined;
  const pendingStudents =
    props.role === 'guru' ? summarizeHomeroomRecaps(recaps.data ?? []).incompleteStudents : 0;
  const config =
    props.role === 'guru'
      ? {
          ...baseConfig,
          sections: baseConfig.sections.map((section) => ({
            ...section,
            items: section.items.map((item) => {
              if (item.href === '/dashboard/presensi' && className !== undefined) {
                return {
                  ...item,
                  label: `Presensi Kelas ${className}`,
                  ...(pendingStudents > 0 && {
                    badge: { label: `${pendingStudents} Belum`, tone: 'amber' as const },
                  }),
                };
              }
              if (
                item.href === '/dashboard/siswa-kelas' &&
                homeroom.data !== undefined &&
                homeroom.data.length > 0
              ) {
                return {
                  ...item,
                  badge: { label: String(homeroom.data.length), tone: 'surface' as const },
                };
              }
              return item;
            }),
          })),
        }
      : baseConfig;
  const displayName = profile?.name ?? config.headerRole;
  const initials = displayName
    .trim()
    .split(/\s+/u)
    .slice(0, 2)
    .map((part) => part[0])
    .join('');
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isMobile = useIsMobile();
  // The drawer always renders full-width labels on phones; collapse is desktop-only.
  const effectiveCollapsed = !isMobile && collapsed;
  const pathname = usePathname();

  const withRole = (href: string) =>
    props.role === 'admin' || href.includes('role=')
      ? href
      : `${href}${href.includes('?') ? '&' : '?'}role=${props.role}`;
  const navHref = (item: NavItem) => {
    // A group row has no destination of its own; it only opens its children.
    if (item.href === undefined && item.children !== undefined) {
      return;
    }
    return withRole(item.href ?? `/dashboard/segera?item=${encodeURIComponent(item.label)}`);
  };
  const isHrefActive = (href: string) => pathOf(href) === pathOf(pathname);
  const isItemActive = (item: NavItem) => {
    if (item.href === undefined) {
      if (item.children !== undefined) {
        return item.children.some((child) => isHrefActive(child.href));
      }
      return pathname === '/dashboard/segera' && searchParams.get('item') === item.label;
    }
    if (isHrefActive(item.href)) {
      return true;
    }
    const children = item.children ?? [];
    return children.some((child) => isHrefActive(child.href));
  };
  const isChildActive = (href: string) => isHrefActive(href);

  const { asideWidth, asideSlide, contentPad, headerInset } = sidebarLayout(
    effectiveCollapsed,
    isMobile,
    drawerOpen,
  );

  return (
    <div className="min-h-screen bg-surface font-body-md text-on-surface antialiased">
      {isMobile && drawerOpen ? (
        <button
          aria-label="Tutup navigasi"
          className="fixed inset-0 z-40 cursor-default bg-black/50"
          onClick={() => {
            setDrawerOpen(false);
          }}
          type="button"
        />
      ) : null}
      <aside
        aria-label="Navigasi utama"
        className={`fixed top-0 left-0 z-50 flex h-full flex-col justify-between bg-pine-deep text-on-primary shadow-[0_8px_24px_rgba(23,63,54,0.12)] transition-all duration-300 print:hidden ${asideWidth} ${asideSlide}`}
        id="app-sidebar"
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div
            className={`flex h-20 items-center border-b border-pine-hover ${
              effectiveCollapsed ? 'justify-center px-0' : 'px-6'
            }`}
          >
            <div className="flex items-center gap-3 overflow-hidden">
              <div
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-gold font-headline-sm font-bold text-pine-deep shadow-sm"
              >
                A
              </div>
              {effectiveCollapsed ? null : (
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-headline-sm text-lg leading-none font-bold tracking-tight text-on-primary">
                      Attendly
                    </span>
                    {className !== undefined ? (
                      <span className="rounded-md bg-pine-hover px-1.5 py-0.5 font-caption text-[10px] font-semibold text-primary-fixed-dim">
                        {className}
                      </span>
                    ) : null}
                  </div>
                  <span className="mt-1 flex items-center gap-1.5 font-caption text-caption tracking-wider text-primary-fixed-dim uppercase">
                    {config.workspace}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3">
            <TooltipProvider delay={150}>
              {config.sections.map((section) => (
                <div key={section.title}>
                  {effectiveCollapsed ? null : (
                    <span className="px-2.5 font-eyebrow text-[11px] tracking-wider text-primary-fixed-dim/70 uppercase">
                      {section.title}
                    </span>
                  )}
                  <nav className="mt-1 space-y-0.5">
                    {section.items.map((item) => (
                      <NavItemRow
                        activeClassName={config.activeClassName}
                        activeIconClassName={config.activeIconClassName}
                        active={isItemActive(item)}
                        collapsed={effectiveCollapsed}
                        href={navHref(item)}
                        isChildActive={isChildActive}
                        item={item}
                        key={item.labelKey ?? item.label}
                        onNavigate={() => {
                          setDrawerOpen(false);
                        }}
                      />
                    ))}
                  </nav>
                </div>
              ))}
            </TooltipProvider>
            {config.callout && !effectiveCollapsed ? <Callout callout={config.callout} /> : null}
          </div>
        </div>

        <ProfileMenu
          align="start"
          config={config}
          displayName={displayName}
          side="top"
          triggerClassName={`flex w-full cursor-pointer items-center gap-2.5 bg-tertiary-container/40 p-3 transition-colors hover:bg-tertiary-container/70 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-gold/60 ${
            effectiveCollapsed ? 'justify-center px-0' : 'justify-start px-3'
          }`}
        >
          <div
            className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${config.user.avatarClassName}`}
          >
            {initials}
          </div>
          {effectiveCollapsed ? null : (
            <div className="flex flex-col overflow-hidden">
              <span className="truncate font-label-md text-xs font-semibold text-on-primary">
                {displayName}
              </span>
              <span className="truncate font-caption text-[10px] text-primary-fixed-dim">
                {config.headerRole}
              </span>
            </div>
          )}
        </ProfileMenu>
      </aside>

      <div
        className={`flex min-h-screen flex-col transition-all duration-300 print:pl-0 ${contentPad}`}
      >
        <header
          className={`fixed top-0 right-0 z-40 flex h-20 items-center justify-between gap-2 border-b border-border-subtle bg-surface-card/90 px-4 shadow-[0_1px_8px_rgba(23,63,54,0.03)] backdrop-blur-xl transition-all duration-300 print:hidden ${headerInset} md:justify-between md:px-8`}
        >
          <div className="flex items-center gap-4">
            {isMobile ? (
              <button
                aria-label="Buka navigasi"
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-canvas-base text-text-primary transition-colors hover:bg-pine-light focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.96]"
                onClick={() => {
                  setDrawerOpen(true);
                }}
                type="button"
              >
                <MaterialIcon className="text-[20px]" name="menu" />
              </button>
            ) : (
              <button
                aria-expanded={!collapsed}
                aria-label="Perkecil atau perluas sidebar"
                className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-canvas-base text-text-primary transition-colors hover:bg-pine-light focus-visible:ring-2 focus-visible:ring-pine-deep/30 focus-visible:outline-none active:scale-[0.96]"
                onClick={() => {
                  setCollapsed(!collapsed);
                }}
                type="button"
              >
                <MaterialIcon className="text-[20px]" name={collapsed ? 'menu' : 'menu_open'} />
              </button>
            )}
            <div className="hidden items-center gap-6 md:flex">
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="font-headline-sm text-base font-bold text-text-primary">
                    {profile?.school ?? t('school_workspace')}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-status-present px-2 py-0.5 text-[11px] font-semibold tracking-wide text-pine-deep">
                    {profile ? profile.period || t('no_period') : t('period_unavailable')}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-xs text-text-muted">
                  <MaterialIcon className="text-[14px] text-amber-dark" name="calendar_today" />
                  <span>
                    {profile &&
                      new Intl.DateTimeFormat('id-ID', {
                        dateStyle: 'full',
                        timeZone: profile.time_zone,
                      }).format(new Date())}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <ProfileMenu
              align="end"
              config={config}
              displayName={displayName}
              side="bottom"
              triggerClassName="flex cursor-pointer items-center gap-3 rounded-xl py-1 pl-3 transition-colors hover:bg-canvas-base active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine-deep/30"
            >
              <div className="hidden flex-col text-right sm:flex">
                <span className="text-sm leading-snug font-semibold text-text-primary">
                  {displayName}
                </span>
                <span className="text-xs leading-tight text-text-muted">{config.headerRole}</span>
              </div>
              <div className="flex size-8 items-center justify-center rounded-full bg-pine-deep shadow-sm">
                <MaterialIcon className="text-[18px] text-on-primary" name="person" />
              </div>
            </ProfileMenu>
          </div>
        </header>

        <main className="relative flex-1 bg-surface pt-20 print:bg-white print:pt-0">
          <div className="flex w-full flex-col px-4 py-6 md:px-8 print:p-0">{props.children}</div>
        </main>
      </div>
    </div>
  );
};
