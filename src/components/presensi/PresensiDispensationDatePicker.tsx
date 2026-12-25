'use client';

import { id as idLocale } from 'date-fns/locale';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  dispensationDateValue,
  formatDispensationDate,
  parseDispensationDate,
} from '@/components/presensi/presensiDispensation';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

/**
 * Date-range picker for absence letters, using the shared calendar so a letter can
 * cover one or several days.
 *
 * @param props - Current ISO range, disabled/invalid state, and change handler.
 * @returns Popover trigger with a range calendar.
 */
export function PresensiDispensationDatePicker(props: {
  disabled?: boolean;
  endDate: string;
  invalid?: boolean;
  onChange: (range: { endDate: string; startDate: string }) => void;
  startDate: string;
}) {
  const t = useTranslations('PresensiPage');
  const [open, setOpen] = useState(false);
  const from = parseDispensationDate(props.startDate) ?? undefined;
  const to = parseDispensationDate(props.endDate) ?? undefined;

  let label = t('upload_date_range_placeholder');
  if (props.startDate !== '') {
    label =
      props.endDate !== '' && props.endDate !== props.startDate
        ? `${formatDispensationDate(props.startDate)} – ${formatDispensationDate(props.endDate)}`
        : formatDispensationDate(props.startDate);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={t('upload_date_range_label')}
        className={`inline-flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-surface-card px-3 font-label-md text-label-md shadow-xs transition-all focus:border-pine-deep focus:ring-1 focus:ring-pine-deep focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          props.invalid
            ? 'border-error text-error focus:border-error focus:ring-error'
            : 'border-border-control text-on-surface'
        }`}
        disabled={props.disabled}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span
            className={`material-symbols-outlined text-[18px] ${props.invalid ? 'text-error' : 'text-pine-deep'}`}
          >
            calendar_month
          </span>
          <span className="truncate font-semibold">{label}</span>
        </span>
        <span className="material-symbols-outlined text-[18px] text-text-muted">expand_more</span>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto border border-border-control bg-surface-card p-0 text-on-surface shadow-xl"
      >
        <Calendar
          className="[--cell-size:--spacing(9)] bg-surface-card text-on-surface"
          defaultMonth={from}
          locale={idLocale}
          mode="range"
          required
          selected={from === undefined ? undefined : { from, to }}
          weekStartsOn={1}
          onSelect={(range) => {
            if (range?.from === undefined) {
              return;
            }
            props.onChange({
              endDate: range.to === undefined ? '' : dispensationDateValue(range.to),
              startDate: dispensationDateValue(range.from),
            });
          }}
        />
        <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-3 py-2">
          <span className="font-caption text-caption text-text-muted">
            {t('upload_date_range_hint')}
          </span>
          <button
            className="rounded-md px-2 py-1 font-label-md text-label-md font-semibold text-pine-deep transition-colors hover:bg-surface-container"
            onClick={() => {
              setOpen(false);
            }}
            type="button"
          >
            {t('date_range_done')}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
