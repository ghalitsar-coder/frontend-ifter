'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { DailyStaffAttendance, StaffAttendanceDay } from '@/services/presensiApi';
import {
  getPersonalStaffAttendance,
  getStaffAttendanceDay,
  PresensiApiError,
  saveStaffAttendance,
} from '@/services/presensiApi';

const statusLabels = {
  hadir: 'Hadir',
  terlambat: 'Terlambat',
  izin: 'Izin',
  sakit: 'Sakit',
  alpa: 'Alpa',
};

const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const panelClass = 'rounded-2xl border border-border-subtle bg-surface-card p-5 shadow-sm';
const fieldClass = 'grid gap-1.5 text-sm font-medium text-on-surface';

function LoadError({ message, reload }: { message: string; reload: () => Promise<unknown> }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-error" role="alert">
        {message}
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          await reload();
        }}
      >
        Muat ulang
      </Button>
    </div>
  );
}

function textField(data: FormData, name: string) {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
}

function StaffRow({
  staff,
  date,
  onSaved,
  reload,
}: {
  staff: DailyStaffAttendance;
  date: string;
  onSaved: (row: DailyStaffAttendance, date: string) => void;
  reload: () => Promise<boolean>;
}) {
  const save = useMutation({
    mutationFn: async (data: FormData) =>
      await saveStaffAttendance(staff.staff_id, {
        tanggal: date,
        status: textField(data, 'status'),
        keterangan: textField(data, 'note'),
        revision: staff.revision,
      }),
    onSuccess: (row) => {
      onSaved(row, date);
    },
  });
  const code = save.error instanceof PresensiApiError ? save.error.code : '';
  const changed = code === 'attendance_conflict' || code === 'recap_locked';
  let failure = 'Status staf gagal disimpan. Silakan coba lagi.';
  if (code === 'attendance_conflict') {
    failure = 'Status staf sudah berubah. Muat data terbaru sebelum mengoreksi.';
  } else if (code === 'recap_locked') {
    failure = 'Rekap sudah dikunci. Perubahan tidak disimpan.';
  }

  const disabled = save.isPending || staff.period_locked || changed;
  const saveLabel = save.isPending ? 'Menyimpan…' : 'Simpan';

  if (staff.inactive && staff.attendance) {
    return (
      <article className={panelClass}>
        <h2 className="font-semibold text-text-primary">{staff.nama} (nonaktif)</h2>
        <p>{statusLabels[staff.attendance.status]}</p>
        {staff.attendance.keterangan && <p>{staff.attendance.keterangan}</p>}
      </article>
    );
  }

  return (
    <form
      className={panelClass}
      onSubmit={(event) => {
        event.preventDefault();
        if (!disabled) {
          save.mutate(new FormData(event.currentTarget));
        }
      }}
    >
      <h2 className="mb-3 font-semibold text-text-primary">{staff.nama}</h2>
      <fieldset
        className="grid items-end gap-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(12rem,3fr)_auto]"
        disabled={disabled}
      >
        <label className={fieldClass}>
          Status
          <select
            className="h-8 rounded-lg border border-input bg-transparent px-2.5 disabled:opacity-50"
            name="status"
            required
            defaultValue={staff.attendance?.status ?? ''}
          >
            <option value="">Pilih status</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className={fieldClass} htmlFor={`staff-note-${staff.staff_id}`}>
          Keterangan
          <Input
            id={`staff-note-${staff.staff_id}`}
            name="note"
            maxLength={500}
            defaultValue={staff.attendance?.keterangan ?? ''}
          />
        </label>
        <Button type="submit" disabled={disabled}>
          {staff.period_locked ? 'Rekap dikunci' : saveLabel}
        </Button>
      </fieldset>
      {save.isError ? (
        <p className="mt-3 text-sm text-error" role="alert">
          {failure}
        </p>
      ) : null}
      {changed && !staff.period_locked ? (
        <Button
          className="mt-3"
          type="button"
          variant="outline"
          onClick={async () => {
            if (await reload()) {
              save.reset();
            }
          }}
        >
          Muat data terbaru
        </Button>
      ) : null}
    </form>
  );
}

function ManualLog({ schoolId }: { schoolId?: number }) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState('');
  const [today, setToday] = useState('');
  const [saved, setSaved] = useState<{ date: string; name: string }>();
  const key = ['staff-daily', schoolId, date] as const;
  const day = useQuery({
    queryKey: key,
    queryFn: async () => await getStaffAttendanceDay(date),
    refetchOnWindowFocus: false,
    retry: false,
  });

  return (
    <>
      <div className={panelClass}>
        <label className={fieldClass} htmlFor="staff-log-date">
          Tanggal
          <Input
            id="staff-log-date"
            type="date"
            className="w-fit"
            value={date || (day.data?.tanggal ?? '')}
            max={day.data?.today ?? today}
            onChange={(event) => {
              setToday(day.data?.today ?? today);
              setDate(event.target.value);
              setSaved(undefined);
            }}
          />
        </label>
        {day.data ? <p className="mt-2 text-xs text-text-muted">{day.data.time_zone}</p> : null}
      </div>
      {day.isError && (
        <LoadError
          message="Daftar staf gagal dimuat. Periksa tanggal yang dipilih."
          reload={day.refetch}
        />
      )}
      {day.isPending && <output className="block">Memuat daftar staf…</output>}
      {day.isSuccess && (
        <>
          {saved?.date === day.data.tanggal ? (
            <output className="block text-sm font-semibold text-pine-deep">
              Tersimpan untuk {saved.name}.
            </output>
          ) : null}
          {day.data.staff.length > 0 ? (
            day.data.staff.map((staff) => (
              <StaffRow
                key={`${day.data.tanggal}:${staff.staff_id}:${staff.revision}`}
                date={day.data.tanggal}
                staff={staff}
                reload={async () => {
                  const result = await day.refetch();
                  return !result.isError;
                }}
                onSaved={(row, savedDate) => {
                  queryClient.setQueryData<StaffAttendanceDay>(
                    key,
                    (current) =>
                      current && {
                        ...current,
                        staff: current.staff.map((entry) =>
                          entry.staff_id === row.staff_id ? row : entry,
                        ),
                      },
                  );
                  setSaved({ date: savedDate, name: row.nama });
                }}
              />
            ))
          ) : (
            <p>Belum ada staf aktif.</p>
          )}
        </>
      )}
    </>
  );
}

function PersonalLog({ schoolId, accountId }: { schoolId?: number; accountId?: string }) {
  const [period, setPeriod] = useState('');
  const history = useQuery({
    queryKey: ['personal-attendance', schoolId, accountId, period],
    queryFn: async () => await getPersonalStaffAttendance(period),
    gcTime: 0,
    retry: false,
  });
  const defaultPeriod = history.data
    ? `${history.data.tahun}-${String(history.data.bulan).padStart(2, '0')}`
    : '';
  const timeFormat = new Intl.DateTimeFormat('en-GB', {
    timeStyle: 'short',
    timeZone: history.data?.time_zone,
  });

  return (
    <>
      <div className={panelClass}>
        <label className={fieldClass} htmlFor="staff-log-month">
          Bulan
          <Input
            id="staff-log-month"
            type="month"
            className="w-fit"
            value={period || defaultPeriod}
            onChange={(event) => {
              setPeriod(event.target.value);
            }}
          />
        </label>
        {history.data ? (
          <p className="mt-2 text-xs text-text-muted">{history.data.time_zone}</p>
        ) : null}
      </div>
      {history.isError && (
        <LoadError message="Riwayat presensi gagal dimuat." reload={history.refetch} />
      )}
      {history.isPending && <output className="block">Memuat riwayat presensi…</output>}
      {history.isSuccess && history.data.records.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface-card">
          <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
            <thead className="bg-surface-container-low">
              <tr>
                {['Tanggal', 'Status', 'Masuk', 'Pulang', 'Metode', 'Keterangan'].map((label) => (
                  <th className="p-3" key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.data.records.map((record) => (
                <tr className="border-t border-border-subtle" key={record.tanggal}>
                  <th className="p-3 font-medium" scope="row">
                    {dateFormat.format(new Date(record.tanggal))}
                  </th>
                  <td className="p-3">{statusLabels[record.status]}</td>
                  <td className="p-3">
                    {record.jam_masuk ? timeFormat.format(new Date(record.jam_masuk)) : '—'}
                  </td>
                  <td className="p-3">
                    {record.jam_pulang ? timeFormat.format(new Date(record.jam_pulang)) : '—'}
                  </td>
                  <td className="p-3">{record.metode === 'qr' ? 'QR' : 'Manual'}</td>
                  <td className="p-3 wrap-break-word">{record.keterangan ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {history.isSuccess && history.data.records.length === 0 && (
        <p className={panelClass}>Belum ada catatan pada bulan ini.</p>
      )}
    </>
  );
}

export function StaffLog({
  schoolId,
  accountId,
  manual,
}: {
  schoolId?: number;
  accountId?: string;
  manual: boolean;
}) {
  return (
    <section className="mx-auto w-full max-w-6xl space-y-5">
      <h1 className="font-headline-lg text-3xl font-bold text-text-primary">
        {manual ? 'Status Staf Manual' : 'Riwayat Presensi Saya'}
      </h1>
      {manual ? (
        <ManualLog schoolId={schoolId} />
      ) : (
        <PersonalLog accountId={accountId} schoolId={schoolId} />
      )}
    </section>
  );
}
