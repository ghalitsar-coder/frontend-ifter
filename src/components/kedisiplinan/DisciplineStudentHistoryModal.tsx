'use client';

import { Calendar, FileText, ShieldAlert, User, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  fetchCounselingRecords,
  fetchParentSummons,
  fetchStudentViolations,
} from '@/services/disciplineApi';
import type {
  CounselingRecord,
  ParentSummonsRecord,
  StudentViolationRecord,
} from '@/services/disciplineApi';

export type StudentProfileTarget = {
  studentId: number;
  studentName: string;
  studentNis: string;
  studentClass: string;
  totalPoints: number;
  pointStatus: string;
};

/**
 * Unified student discipline profile modal displaying violation records,
 * BK counseling history, and parent summons letters for one student.
 *
 * @param props - Modal target student and close callback.
 * @returns Rendered modal or null when closed.
 */
export function DisciplineStudentHistoryModal(props: {
  student: StudentProfileTarget | null;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [violations, setViolations] = useState<StudentViolationRecord[]>([]);
  const [counseling, setCounseling] = useState<CounselingRecord[]>([]);
  const [summons, setSummons] = useState<ParentSummonsRecord[]>([]);

  useEffect(() => {
    const targetId = props.student?.studentId;
    if (!targetId) {
      return;
    }
    let active = true;
    setLoading(true);
    setLoadError(false);

    void Promise.all([
      fetchStudentViolations({ studentId: targetId }),
      fetchCounselingRecords({ studentId: targetId }),
      fetchParentSummons({ studentId: targetId }),
    ])
      .then(([v, c, s]) => {
        if (!active) {
          return;
        }
        setViolations(v);
        setCounseling(c);
        setSummons(s);
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setLoadError(true);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [props.student?.studentId]);

  if (!props.student) {
    return null;
  }

  const totalPoints =
    violations.length > 0
      ? violations.reduce((sum, v) => sum + v.poin, 0)
      : props.student.totalPoints;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between border-b border-border bg-surface-container-low px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-pine-deep text-amber-gold">
              <User className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                Profil & Riwayat Kedisiplinan — {props.student.studentName}
              </h3>
              <p className="text-xs text-muted-foreground">
                Kelas {props.student.studentClass} • NIS: {props.student.studentNis} • Status:{' '}
                <span className="font-bold text-pine-deep">{props.student.pointStatus}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Tutup profil siswa"
            onClick={props.onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {/* Summary strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface-container-low p-3">
              <p className="text-[11px] font-semibold text-muted-foreground">Akumulasi Poin</p>
              <p className="mt-1 text-xl font-black text-red-700">{totalPoints} Poin</p>
            </div>
            <div className="rounded-xl border border-border bg-surface-container-low p-3">
              <p className="text-[11px] font-semibold text-muted-foreground">Catatan Pelanggaran</p>
              <p className="mt-1 text-xl font-black text-foreground">{violations.length}</p>
            </div>
            <div className="rounded-xl border border-border bg-surface-container-low p-3">
              <p className="text-[11px] font-semibold text-muted-foreground">Sesi Bimbingan BK</p>
              <p className="mt-1 text-xl font-black text-pine-deep">{counseling.length}</p>
            </div>
            <div className="rounded-xl border border-border bg-surface-container-low p-3">
              <p className="text-[11px] font-semibold text-muted-foreground">Surat Panggilan</p>
              <p className="mt-1 text-xl font-black text-amber-dark">{summons.length}</p>
            </div>
          </div>

          {loading ? (
            <div className="rounded-xl border border-border p-6 text-center text-muted-foreground">
              Memuat riwayat lengkap siswa...
            </div>
          ) : (loadError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
            >
              Sebagian riwayat siswa gagal dimuat. Silakan coba lagi.
            </div>
          ) : (
            <>
              {/* Violations */}
              <section className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-foreground uppercase">
                  <ShieldAlert className="size-4 text-red-600" />
                  <span>Riwayat Pelanggaran ({violations.length})</span>
                </h4>
                {violations.length === 0 ? (
                  <p className="rounded-xl border border-border p-3 text-muted-foreground">
                    Belum ada pelanggaran tercatat.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {violations.map((v) => (
                      <div
                        key={v.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5"
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-pine-deep/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-pine-deep">
                              {v.violation_code}
                            </span>
                            <span className="font-bold text-foreground">{v.violation_name}</span>
                            <span className="text-muted-foreground">• {v.tanggal}</span>
                          </div>
                          {v.keterangan && (
                            <p className="text-[11px] text-foreground/85">{v.keterangan}</p>
                          )}
                          {v.tindak_lanjut && (
                            <p className="text-[11px] text-pine-deep">
                              Tindak lanjut: {v.tindak_lanjut}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 rounded-md bg-red-100 px-2 py-0.5 font-bold text-red-700">
                          +{v.poin}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Counseling */}
              <section className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-foreground uppercase">
                  <Calendar className="size-4 text-pine-deep" />
                  <span>Rekam Bimbingan BK ({counseling.length})</span>
                </h4>
                {counseling.length === 0 ? (
                  <p className="rounded-xl border border-border p-3 text-muted-foreground">
                    Belum ada sesi bimbingan konseling.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {counseling.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-foreground">{c.topik}</span>
                          <span className="rounded-full bg-pine-light px-2 py-0.5 text-[10px] font-bold text-pine-deep uppercase">
                            {c.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {c.tanggal} • Konselor: {c.counselor_name ?? 'Petugas BK'}
                        </p>
                        {c.catatan && (
                          <p className="mt-1 text-[11px] text-foreground/85">{c.catatan}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Summons */}
              <section className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-foreground uppercase">
                  <FileText className="size-4 text-amber-dark" />
                  <span>Surat Pemanggilan Orang Tua ({summons.length})</span>
                </h4>
                {summons.length === 0 ? (
                  <p className="rounded-xl border border-border p-3 text-muted-foreground">
                    Belum ada surat pemanggilan orang tua.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {summons.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-border bg-surface-container-low px-3.5 py-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-foreground">
                            {s.nomor_surat}
                          </span>
                          <span className="rounded-full bg-amber-surface px-2 py-0.5 text-[10px] font-bold text-amber-dark uppercase">
                            {s.status}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Pertemuan: {s.jadwal_pertemuan.slice(0, 16).replace('T', ' ')} •{' '}
                          {s.ruangan}
                        </p>
                        <p className="mt-1 text-[11px] text-foreground/85">{s.alasan}</p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ))}
        </div>

        <div className="flex justify-end border-t border-border bg-surface-container-low px-6 py-3">
          <button
            type="button"
            onClick={props.onClose}
            className="rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
