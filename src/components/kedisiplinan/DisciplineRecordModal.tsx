'use client';

import { Gavel, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import type { SchoolStudentRecord, ViolationTypeRecord } from '@/services/disciplineApi';
import type { ClassRecord } from '@/services/presensiApi';
import type { DisciplineIncident, NewIncidentFormData } from '@/types/discipline';
import { schoolDate } from '@/utils/schoolDate';

type RecordModalProps = {
  classes: ClassRecord[];
  editingIncident: DisciplineIncident | null;
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (data: NewIncidentFormData) => void;
  students: SchoolStudentRecord[];
  violationTypes: ViolationTypeRecord[];
};

function initialRecord(props: RecordModalProps) {
  const incident = props.editingIncident;
  if (incident) {
    return {
      className: incident.studentClass,
      studentId: incident.studentId ?? 0,
      typeId: incident.violationTypeId ?? 0,
      points: incident.points,
      date: incident.date || schoolDate(),
      description: incident.description || '',
      immediateAction: incident.immediateAction || '',
    };
  }
  const firstClass = props.classes[0]?.nama_kelas ?? props.students[0]?.nama_kelas ?? '';
  const firstStudent =
    props.students.find((student) => student.nama_kelas === firstClass) ?? props.students[0];
  const firstType = props.violationTypes.find((type) => type.is_active);
  return {
    className: firstStudent?.nama_kelas ?? firstClass,
    studentId: firstStudent?.id ?? 0,
    typeId: firstType?.id ?? 0,
    points: firstType?.poin_default ?? 3,
    date: schoolDate(),
    description: '',
    immediateAction: '',
  };
}

function RecordForm(props: RecordModalProps & { initial: ReturnType<typeof initialRecord> }) {
  const t = useTranslations('DisciplinePage');

  const typePool = props.violationTypes.filter(
    (type) => type.is_active || type.id === props.editingIncident?.violationTypeId,
  );
  const { initial } = props;
  const [selectedClassName, setSelectedClassName] = useState(initial.className);
  const [selectedStudentId, setSelectedStudentId] = useState(initial.studentId);
  const [selectedTypeId, setSelectedTypeId] = useState(initial.typeId);
  const [points, setPoints] = useState(initial.points);
  const [date, setDate] = useState(initial.date);
  const [description, setDescription] = useState(initial.description);
  const [immediateAction, setImmediateAction] = useState(initial.immediateAction);

  const classNames =
    props.classes.length > 0
      ? props.classes.map((c) => c.nama_kelas)
      : [...new Set(props.students.map((s) => s.nama_kelas))];

  const filteredStudents = selectedClassName
    ? props.students.filter((s) => s.nama_kelas === selectedClassName)
    : props.students;

  const chosenStudent = filteredStudents.find((s) => s.id === selectedStudentId);
  const chosenType = typePool.find((vt) => vt.id === selectedTypeId);
  const canSave = Boolean((props.editingIncident ?? chosenStudent) && chosenType && date);

  const handleClassChange = (nextClass: string) => {
    setSelectedClassName(nextClass);
    setSelectedStudentId(props.students.find((s) => s.nama_kelas === nextClass)?.id ?? 0);
  };

  const handleTypeChange = (nextId: number) => {
    setSelectedTypeId(nextId);
    const found = props.violationTypes.find((vt) => vt.id === nextId);
    if (found) {
      setPoints(
        nextId === props.editingIncident?.violationTypeId
          ? props.editingIncident.points
          : found.poin_default,
      );
    }
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!canSave || !chosenType || props.isSubmitting) {
      return;
    }

    props.onSubmit({
      studentId: props.editingIncident?.studentId ?? chosenStudent?.id,
      violationTypeId: chosenType.id,
      points: Math.max(0, points || 0),
      date,
      description: description.trim(),
      immediateAction: immediateAction.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex animate-in items-center justify-center bg-black/50 p-4 backdrop-blur-xs duration-150 fade-in">
      <div className="w-full max-w-xl animate-in overflow-hidden rounded-2xl border border-border bg-card shadow-2xl duration-150 zoom-in-95">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border bg-surface-container-low p-6">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-pine-deep text-amber-gold shadow-xs">
              <Gavel className="size-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">
                {props.editingIncident ? t('modal_title_edit') : t('modal_title')}
              </h3>
              <p className="text-xs text-muted-foreground">{t('modal_subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6 text-xs">
          {props.editingIncident ? (
            <div className="rounded-xl border border-border bg-surface-container-low p-3">
              <p className="font-bold text-foreground">{props.editingIncident.studentName}</p>
              <p className="text-[11px] text-muted-foreground">
                Kelas {props.editingIncident.studentClass} • NIS: {props.editingIncident.studentNis}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block font-bold text-foreground">{t('field_class')}</label>
                <select
                  value={selectedClassName}
                  onChange={(e) => {
                    handleClassChange(e.target.value);
                  }}
                  className="w-full rounded-xl border border-border bg-surface-container-low p-2.5 text-xs text-foreground focus:border-pine-deep focus:outline-hidden"
                >
                  {classNames.map((name) => (
                    <option key={name} value={name}>
                      Kelas {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block font-bold text-foreground">{t('field_student')}</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => {
                    setSelectedStudentId(Number(e.target.value));
                  }}
                  className="w-full rounded-xl border border-border bg-surface-container-low p-2.5 text-xs text-foreground focus:border-pine-deep focus:outline-hidden"
                >
                  {filteredStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama} (NIS: {s.nis ?? '-'})
                    </option>
                  ))}
                  {filteredStudents.length === 0 && (
                    <option value={0}>Tidak ada siswa aktif di kelas ini</option>
                  )}
                </select>
              </div>
            </div>
          )}

          {/* Kode Pelanggaran & Bobot Poin */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block font-bold text-foreground">{t('field_category')}</label>
              <select
                value={selectedTypeId}
                onChange={(e) => {
                  handleTypeChange(Number(e.target.value));
                }}
                className="w-full rounded-xl border border-border bg-surface-container-low p-2.5 text-xs text-foreground focus:border-pine-deep focus:outline-hidden"
              >
                {typePool.map((vt) => (
                  <option key={vt.id} value={vt.id}>
                    [{vt.kode}] {vt.nama} (+{vt.poin_default} Poin)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block font-bold text-foreground">{t('field_points')}</label>
              <input
                type="number"
                min={0}
                value={points}
                onChange={(e) => {
                  setPoints(Number(e.target.value));
                }}
                className="w-full rounded-xl border border-border bg-surface-container-low p-2.5 text-xs font-bold text-foreground focus:border-pine-deep focus:outline-hidden"
              />
            </div>
          </div>

          {/* Tanggal & Lokasi */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block font-bold text-foreground">{t('field_datetime')}</label>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                }}
                className="w-full rounded-xl border border-border bg-surface-container-low p-2 text-xs text-foreground focus:border-pine-deep focus:outline-hidden"
              />
            </div>
          </div>

          {/* Deskripsi Kronologi */}
          <div className="space-y-1.5">
            <label className="block font-bold text-foreground">{t('field_description')}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
              }}
              placeholder={t('field_description_placeholder')}
              className="w-full rounded-xl border border-border bg-surface-container-low p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-pine-deep focus:outline-hidden"
            />
          </div>

          {/* Tindak Lanjut */}
          <div className="space-y-1.5">
            <label className="block font-bold text-foreground">{t('field_action')}</label>
            <input
              type="text"
              value={immediateAction}
              onChange={(e) => {
                setImmediateAction(e.target.value);
              }}
              placeholder={t('field_action_placeholder')}
              className="w-full rounded-xl border border-border bg-surface-container-low p-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-pine-deep focus:outline-hidden"
            />
          </div>

          {!canSave && (
            <output className="text-muted-foreground">{t('incident_selection_required')}</output>
          )}

          {/* Modal Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={props.onClose}
              className="rounded-xl border border-border bg-background px-4 py-2 font-semibold text-foreground transition-colors hover:bg-muted"
            >
              {t('btn_cancel')}
            </button>
            <button
              type="submit"
              disabled={!canSave || props.isSubmitting}
              className="rounded-xl bg-pine-deep px-5 py-2 font-bold text-white shadow-xs transition-colors hover:bg-pine-hover disabled:opacity-50"
            >
              {props.editingIncident ? t('btn_save_edit') : t('btn_submit_incident')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Modal form for creating or editing a student disciplinary violation.
 *
 * @param props - Component properties.
 * @returns Rendered recording/editing modal dialog.
 */
export function DisciplineRecordModal(props: RecordModalProps) {
  if (!props.isOpen) {
    return null;
  }
  const initial = initialRecord(props);
  return (
    <RecordForm
      key={JSON.stringify([props.editingIncident?.id, initial])}
      {...props}
      initial={initial}
    />
  );
}
