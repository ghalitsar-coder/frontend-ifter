import { MasterIcon } from '@/components/master-data/MasterIcon';

const cellClass = 'py-4 px-6';

/**
 * Empty-state row shown when a master-data table has no matching records.
 *
 * @param props - Number of table columns and the message to display.
 * @returns A single full-width table row.
 */
export function MasterTableEmpty(props: { columns: number; message: string }) {
  return (
    <tr>
      <td className={`${cellClass} text-center text-sm text-text-muted`} colSpan={props.columns}>
        {props.message}
      </td>
    </tr>
  );
}

/**
 * Loading-state row shown while a master-data table is fetching records.
 *
 * @param props - Number of table columns.
 * @returns A single full-width table row with a spinner glyph.
 */
export function MasterTableLoading(props: { columns: number }) {
  return (
    <tr>
      <td className={`${cellClass} text-center text-sm text-text-muted`} colSpan={props.columns}>
        <MasterIcon className="mr-1 align-middle text-[18px]" name="progress_activity" />
        Memuat data…
      </td>
    </tr>
  );
}

/**
 * Error-state row shown when a master-data request fails, with a retry action.
 *
 * @param props - Number of table columns, message, and retry handler.
 * @returns A single full-width table row.
 */
export function MasterTableError(props: { columns: number; message: string; onRetry: () => void }) {
  return (
    <tr>
      <td className={`${cellClass} text-center text-sm text-error`} colSpan={props.columns}>
        <span role="alert">{props.message}</span>
        <button
          className="ml-3 rounded-lg border border-border-control px-2.5 py-1 text-caption font-semibold text-pine-deep hover:bg-pine-light"
          onClick={props.onRetry}
          type="button"
        >
          Muat ulang
        </button>
      </td>
    </tr>
  );
}

/**
 * Editorial page heading used by the Stitch master-data screens: eyebrow, title, subtitle
 * and a right-aligned action cluster.
 *
 * @param props - Heading text plus optional actions.
 * @returns The page header section.
 */
export function MasterPageHeader(props: {
  eyebrow: string;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  eyebrowTone?: 'muted' | 'pine';
}) {
  const eyebrowTone = props.eyebrowTone === 'pine' ? 'text-pine-deep' : 'text-text-muted';
  return (
    <section className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
      <div className="flex max-w-2xl flex-col gap-2">
        <span className={`font-eyebrow text-eyebrow tracking-widest uppercase ${eyebrowTone}`}>
          {props.eyebrow}
        </span>
        <h1 className="font-headline-lg text-headline-lg text-text-primary">{props.title}</h1>
        <p className="font-body-md text-body-md text-text-muted">{props.subtitle}</p>
      </div>
      {props.actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">{props.actions}</div>
      ) : null}
    </section>
  );
}

/**
 * Primary pine button matching the Stitch master-data export.
 *
 * @param props - Button props plus an optional Material icon name.
 * @returns The styled button.
 */
export function MasterButton(props: React.ComponentProps<'button'> & { icon?: string }) {
  const { icon, children, className, ...rest } = props;
  return (
    <button
      className={`inline-flex h-11 items-center gap-2 rounded-xl bg-pine-deep px-5 font-label-md text-label-md font-semibold text-on-primary transition-all duration-150 hover:-translate-y-0.5 hover:bg-pine-hover active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${className ?? ''}`}
      type="button"
      {...rest}
    >
      {icon ? <MasterIcon className="text-[18px]" name={icon} /> : null}
      {children}
    </button>
  );
}

/**
 * Secondary (outlined card) button matching the Stitch master-data export.
 *
 * @param props - Button props plus an optional Material icon name.
 * @returns The styled button.
 */
export function MasterSecondaryButton(props: React.ComponentProps<'button'> & { icon?: string }) {
  const { icon, children, className, ...rest } = props;
  return (
    <button
      className={`inline-flex h-11 items-center gap-2 rounded-xl border border-border-control bg-surface-card px-5 font-label-md text-label-md font-semibold text-pine-deep transition-all duration-150 hover:bg-canvas-base active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 ${className ?? ''}`}
      type="button"
      {...rest}
    >
      {icon ? <MasterIcon className="text-[18px]" name={icon} /> : null}
      {children}
    </button>
  );
}
