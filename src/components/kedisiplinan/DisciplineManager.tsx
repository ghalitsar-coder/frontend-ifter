'use client';

import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { DisciplineClassInspectionModal } from '@/components/kedisiplinan/DisciplineClassInspectionModal';
import { exportDisciplineIncidentsExcel } from '@/components/kedisiplinan/disciplineExcel';
import { DisciplineFilterBar } from '@/components/kedisiplinan/DisciplineFilterBar';
import { DisciplineHeader } from '@/components/kedisiplinan/DisciplineHeader';
import { DisciplineIncidentTable } from '@/components/kedisiplinan/DisciplineIncidentTable';
import { DisciplineMetrics } from '@/components/kedisiplinan/DisciplineMetrics';
import { DisciplineReadOnlyBanner } from '@/components/kedisiplinan/DisciplineReadOnlyBanner';
import { DisciplineRecordModal } from '@/components/kedisiplinan/DisciplineRecordModal';
import { DisciplineRuleCatalog } from '@/components/kedisiplinan/DisciplineRuleCatalog';
import { DisciplineSidebar } from '@/components/kedisiplinan/DisciplineSidebar';
import { DisciplineStudentHistoryModal } from '@/components/kedisiplinan/DisciplineStudentHistoryModal';
import type { StudentProfileTarget } from '@/components/kedisiplinan/DisciplineStudentHistoryModal';
import { DisciplineViolationTypesModal } from '@/components/kedisiplinan/DisciplineViolationTypesModal';
import { filterDisciplineIncidents } from '@/data/mockDiscipline';
import {
  deleteViolationRecord,
  DisciplineApiError,
  fetchSchoolStudents,
  fetchStudentViolations,
  fetchViolationTypes,
  fetchWatchlist,
  postRecordViolation,
  updateViolationRecord,
} from '@/services/disciplineApi';
import type {
  SchoolStudentRecord,
  StudentViolationRecord,
  ViolationTypeRecord,
  WatchlistStudentRecord,
} from '@/services/disciplineApi';
import { getClasses } from '@/services/presensiApi';
import type { ClassRecord } from '@/services/presensiApi';
import type {
  DisciplineCategory,
  DisciplineFilterState,
  DisciplineIncident,
  IncidentStatus,
  NewIncidentFormData,
} from '@/types/discipline';
import { schoolDate } from '@/utils/schoolDate';

function getStudentAvatarBg(totalPoints: number): string {
  if (totalPoints >= 50) {
    return 'bg-red-100 text-red-700 border border-red-200';
  }
  if (totalPoints >= 30) {
    return 'bg-amber-surface text-amber-dark border border-amber-gold/40';
  }
  return 'bg-pine-light text-pine-deep';
}

function getStudentPointStatus(totalPoints: number): string {
  if (totalPoints >= 100) {
    return 'SP3';
  }
  if (totalPoints >= 75) {
    return 'SP2';
  }
  if (totalPoints >= 50) {
    return 'SP1';
  }
  if (totalPoints >= 30) {
    return 'Panggilan Ortu';
  }
  if (totalPoints >= 15) {
    return 'Pembinaan';
  }
  return 'Aman';
}

function mapCategory(kategori: string): DisciplineCategory {
  if (
    kategori === 'atribut' ||
    kategori === 'kerapihan' ||
    kategori === 'perilaku' ||
    kategori === 'lainnya'
  ) {
    return kategori;
  }
  return 'perilaku';
}

function mapRecordsToIncidents(records: StudentViolationRecord[]): DisciplineIncident[] {
  const totalsByStudent = new Map<number, number>();
  for (const r of records) {
    totalsByStudent.set(r.student_id, (totalsByStudent.get(r.student_id) ?? 0) + r.poin);
  }

  return records.map((r) => {
    const initials = r.student_name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    let status: IncidentStatus = 'baru';
    const followup = r.tindak_lanjut?.toLowerCase() ?? '';
    if (followup.includes('selesai')) {
      status = 'selesai';
    } else if (followup.includes('tinjau') || followup.includes('wali')) {
      status = 'tinjau';
    } else if (r.tindak_lanjut) {
      status = 'tindak';
    }

    const totalPoints = totalsByStudent.get(r.student_id) ?? r.poin;

    return {
      id: String(r.id),
      studentId: r.student_id,
      violationTypeId: r.violation_type_id,
      violationCode: r.violation_code,
      violationName: r.violation_name,
      backendCategory: r.violation_category,
      date: r.tanggal,
      time: `${r.created_at.slice(11, 16)} WIB`,
      studentName: r.student_name,
      studentNis: r.nis ?? '-',
      studentClass: r.nama_kelas ?? '-',
      studentInitials: initials || 'ST',
      studentAvatarBg: getStudentAvatarBg(totalPoints),
      categoryKey: mapCategory(r.violation_category),
      categoryLabel: `${r.violation_code} • ${r.violation_name} (+${r.poin})`,
      points: r.poin,
      description: r.keterangan ?? '',
      location: '-',
      immediateAction: r.tindak_lanjut ?? '',
      recorderName: 'Petugas Kesiswaan',
      recorderRole: 'Kesiswaan & BK',
      studentTotalPoints: totalPoints,
      studentPointStatus: getStudentPointStatus(totalPoints),
      status,
    };
  });
}

async function refreshData<T>(request: Promise<T>, update: (data: T) => void) {
  try {
    update(await request);
  } catch {
    // Keep existing UI state when endpoint is unavailable.
  }
}

/**
 * Interactive coordinator container for Discipline and Student Points management.
 *
 * @returns Rendered discipline management workspace.
 */
export function DisciplineManager({ readOnly = false }: { readOnly?: boolean } = {}) {
  const t = useTranslations('DisciplinePage');
  const router = useRouter();

  const [records, setRecords] = useState<StudentViolationRecord[]>([]);
  const [incidentsUnavailable, setIncidentsUnavailable] = useState(false);
  const [savingIncident, setSavingIncident] = useState(false);
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [students, setStudents] = useState<SchoolStudentRecord[]>([]);
  const [violationTypes, setViolationTypes] = useState<ViolationTypeRecord[]>([]);
  const [watchlist, setWatchlist] = useState<WatchlistStudentRecord[]>([]);
  const [filter, setFilter] = useState<DisciplineFilterState>({
    search: '',
    selectedClass: '',
    selectedCategory: '',
    selectedStatus: '',
    selectedPeriod: 'semester',
    quickTab: 'all',
  });
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState<DisciplineIncident | null>(null);
  const [isInspectionModalOpen, setIsInspectionModalOpen] = useState(false);
  const [isTypesModalOpen, setIsTypesModalOpen] = useState(false);
  const [detailIncident, setDetailIncident] = useState<DisciplineIncident | null>(null);
  const [profileTarget, setProfileTarget] = useState<StudentProfileTarget | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; error: boolean } | null>(null);

  const showToast = (text: string, error = false) => {
    setToastMessage({ text, error });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const loadData = () => {
    void refreshData(getClasses(), setClasses);
    void refreshData(fetchSchoolStudents(), setStudents);
    void refreshData(fetchViolationTypes(true), setViolationTypes);
    void refreshData(fetchWatchlist(1), setWatchlist);
    async function loadViolations() {
      try {
        const items = await fetchStudentViolations();
        setRecords(items);
        setIncidentsUnavailable(false);
      } catch {
        setIncidentsUnavailable(true);
      }
    }
    void loadViolations();
  };

  useEffect(() => {
    loadData();
  }, []);

  const today = schoolDate();
  const [curYear = 2026, curMonth = 1] = today.split('-').map(Number);
  const curMonthPrefix = today.slice(0, 7);
  const prevMonthDate = new Date(Date.UTC(curYear, curMonth - 2, 1));
  const prevMonthPrefix = prevMonthDate.toISOString().slice(0, 7);

  const incidents = mapRecordsToIncidents(records);
  const filtered = filterDisciplineIncidents(incidents, filter, today);

  const curMonthCount = incidents.filter((i) => i.date.startsWith(curMonthPrefix)).length;
  const prevMonthCount = incidents.filter((i) => i.date.startsWith(prevMonthPrefix)).length;
  const inReviewCount = incidents.filter(
    (i) => i.status === 'tinjau' || i.status === 'baru',
  ).length;
  const counselorFollowupCount = incidents.filter((i) => i.status === 'tindak').length;

  const counts = {
    all: incidents.length,
    needAction: incidents.filter((i) => i.status !== 'selesai').length,
    resolved: incidents.filter((i) => i.status === 'selesai').length,
    highPoints: incidents.filter((i) => i.studentTotalPoints >= 30).length,
    showing: filtered.length,
    total: incidents.length,
  };

  const totalPoints = incidents.reduce((sum, item) => sum + item.points, 0);

  const showWriteError = (error: unknown) => {
    if (error instanceof DisciplineApiError) {
      showToast(error.status === 403 ? t('toast_forbidden') : error.message, true);
    } else {
      showToast(t('toast_write_failed'), true);
    }
  };

  const handleSaveIncident = async (formData: NewIncidentFormData) => {
    const { studentId } = formData;
    if (savingIncident || (!editingIncident && studentId === undefined)) {
      return;
    }
    setSavingIncident(true);
    const payload = {
      violation_type_id: formData.violationTypeId,
      poin: formData.points,
      keterangan: formData.description,
      tindak_lanjut: formData.immediateAction,
      tanggal: formData.date,
    };

    try {
      let saved: StudentViolationRecord;
      if (editingIncident) {
        saved = await updateViolationRecord(Number(editingIncident.id), payload);
      } else if (studentId === undefined) {
        return;
      } else {
        saved = await postRecordViolation({ ...payload, student_id: studentId });
      }
      setRecords((current) =>
        editingIncident
          ? current.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...current.filter((item) => item.id !== saved.id)],
      );
      setIsRecordModalOpen(false);
      setEditingIncident(null);
      showToast(editingIncident ? t('toast_incident_updated') : t('toast_incident_saved'));
      void refreshData(fetchWatchlist(1), setWatchlist);
    } catch (error) {
      showWriteError(error);
    } finally {
      setSavingIncident(false);
    }
  };

  const handleDeleteIncident = async (incident: DisciplineIncident) => {
    try {
      const id = Number(incident.id);
      await deleteViolationRecord(id);
      setRecords((current) => current.filter((item) => item.id !== id));
      showToast(t('toast_incident_deleted'));
      void refreshData(fetchWatchlist(1), setWatchlist);
    } catch (error) {
      showWriteError(error);
    }
  };

  const handleExportExcel = async () => {
    const scopeParts = [
      filter.selectedClass ? `Kelas ${filter.selectedClass}` : 'Semua Kelas',
      filter.selectedCategory ? `Kategori ${filter.selectedCategory}` : 'Semua Kategori',
      filter.selectedPeriod === 'month' ? 'Bulan Ini' : 'Semester Aktif',
    ];
    await exportDisciplineIncidentsExcel(filtered, {
      exportDate: today,
      filterLabel: scopeParts.join(' • '),
    });

    showToast(t('toast_exported'));
  };

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-6 right-6 z-50 flex animate-in items-center gap-2 rounded-xl bg-pine-deep px-4 py-3 text-sm font-semibold text-white shadow-xl duration-200 slide-in-from-top-4">
          {toastMessage.error ? (
            <AlertCircle className="size-4.5 text-amber-gold" />
          ) : (
            <CheckCircle2 className="size-4.5 text-amber-gold" />
          )}
          <span role={toastMessage.error ? 'alert' : 'status'}>{toastMessage.text}</span>
        </div>
      )}

      <DisciplineHeader
        readOnly={readOnly}
        onOpenRecordModal={() => {
          if (!readOnly) {
            setEditingIncident(null);
            setIsRecordModalOpen(true);
          }
        }}
        onOpenClassInspection={() => {
          if (!readOnly) {
            setIsInspectionModalOpen(true);
          }
        }}
        onExportExcel={() => {
          void handleExportExcel();
        }}
        onOpenCategoryRules={() => {
          if (!readOnly) {
            setIsTypesModalOpen(true);
          }
        }}
      />

      {readOnly && <DisciplineReadOnlyBanner />}

      {incidentsUnavailable && (
        <p role="alert" className="rounded-xl bg-error-container p-3 text-sm text-error">
          {t('incidents_load_failed')}
        </p>
      )}

      <DisciplineMetrics
        totalIncidents={counts.all}
        accumulatedPoints={totalPoints}
        needActionCount={counts.needAction}
        resolvedCount={counts.resolved}
        inReviewCount={inReviewCount}
        counselorFollowupCount={counselorFollowupCount}
        monthTrendDelta={curMonthCount - prevMonthCount}
      />

      <DisciplineRuleCatalog violationTypes={violationTypes} />

      <div className="space-y-6">
        <div className="min-w-0 space-y-4">
          <DisciplineFilterBar
            classes={classes}
            filter={filter}
            onFilterChange={setFilter}
            counts={counts}
          />

          <DisciplineIncidentTable
            readOnly={readOnly}
            incidents={filtered}
            onViewStudent={(incident) => {
              setProfileTarget({
                studentId: incident.studentId,
                studentName: incident.studentName,
                studentNis: incident.studentNis,
                studentClass: incident.studentClass,
                totalPoints: incident.studentTotalPoints,
                pointStatus: incident.studentPointStatus,
              });
            }}
            onViewDetail={(incident) => {
              setDetailIncident(incident);
            }}
            onEditIncident={(incident) => {
              setEditingIncident(incident);
              setIsRecordModalOpen(true);
            }}
            onDeleteIncident={(incident) => {
              void handleDeleteIncident(incident);
            }}
          />
        </div>

        <DisciplineSidebar
          layout="grid"
          violationTypes={violationTypes}
          watchlist={watchlist}
          onSendParentCall={() => {
            router.push('/dashboard/kedisiplinan/panggilan');
          }}
          onScheduleBk={() => {
            router.push('/dashboard/kedisiplinan/bimbingan');
          }}
          onReviewHistory={() => {
            router.push('/dashboard/kedisiplinan/waspada');
          }}
        />
      </div>

      {!readOnly && (
        <>
          {/* Record / Edit Violation Modal */}
          <DisciplineRecordModal
            isOpen={isRecordModalOpen}
            isSubmitting={savingIncident}
            editingIncident={editingIncident}
            classes={classes}
            students={students}
            violationTypes={violationTypes}
            onClose={() => {
              setIsRecordModalOpen(false);
              setEditingIncident(null);
            }}
            onSubmit={(data) => {
              void handleSaveIncident(data);
            }}
          />

          {/* Violation Types & Codes CRUD Modal */}
          <DisciplineViolationTypesModal
            isOpen={isTypesModalOpen}
            violationTypes={violationTypes}
            onClose={() => {
              setIsTypesModalOpen(false);
            }}
            onChanged={loadData}
            onNotify={showToast}
          />

          {/* Class Daily Inspection Checklist Modal */}
          <DisciplineClassInspectionModal
            isOpen={isInspectionModalOpen}
            classes={classes}
            violationTypes={violationTypes}
            onClose={() => {
              setIsInspectionModalOpen(false);
            }}
            onSaved={() => {
              showToast(t('toast_inspection_saved'));
              loadData();
            }}
          />
        </>
      )}

      <DisciplineStudentHistoryModal
        student={profileTarget}
        onClose={() => {
          setProfileTarget(null);
        }}
      />

      {/* Incident Detail Drawer/Modal */}
      {detailIncident && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <span className="rounded bg-pine-deep/10 px-2 py-0.5 font-mono text-xs font-bold text-pine-deep">
                  {detailIncident.violationCode}
                </span>
                <h3 className="mt-1 text-base font-bold text-foreground">
                  {detailIncident.studentName} ({detailIncident.studentClass})
                </h3>
                <p className="text-xs text-muted-foreground">
                  NIS: {detailIncident.studentNis} • {detailIncident.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailIncident(null);
                }}
                className="rounded-lg px-2 py-1 text-xs font-bold text-muted-foreground hover:bg-muted"
              >
                Tutup
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <p className="font-semibold text-muted-foreground">Jenis Pelanggaran & Poin</p>
                <p className="font-bold text-foreground">
                  {detailIncident.violationName} (+{detailIncident.points} Poin)
                </p>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Kronologi Kejadian</p>
                <p className="text-foreground">{detailIncident.description}</p>
              </div>
              <div>
                <p className="font-semibold text-muted-foreground">Tindak Lanjut</p>
                <p className="text-foreground">
                  {detailIncident.immediateAction || 'Belum ada catatan tindak lanjut.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
