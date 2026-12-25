'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { MaterialIcon } from '@/components/landing/MaterialIcon';
import { PresensiClassHero } from '@/components/presensi/PresensiClassHero';
import { PresensiDispensationModal } from '@/components/presensi/PresensiDispensationModal';
import { findApprovedLetter } from '@/components/presensi/presensiDispensation';
import { isUnauthorized, presensiErrorKey } from '@/components/presensi/presensiErrors';
import { PresensiMetricGrid } from '@/components/presensi/PresensiMetricGrid';
import { PresensiNotice } from '@/components/presensi/PresensiNotice';
import {
  daysInMonth,
  periodDateValue,
  periodSelectionForDate,
  PresensiPeriodFilter,
  semesterCalendarYear,
  semesterMonths,
} from '@/components/presensi/PresensiPeriodFilter';
import type { PresensiSemester } from '@/components/presensi/PresensiPeriodFilter';
import { PresensiProgressBarRow } from '@/components/presensi/PresensiProgressBarRow';
import { PresensiRosterList } from '@/components/presensi/PresensiRosterList';
import type { PresensiRosterEntry } from '@/components/presensi/PresensiRosterList';
import { PresensiRosterToolbar } from '@/components/presensi/PresensiRosterToolbar';
import type { PresensiSortOption } from '@/components/presensi/PresensiRosterToolbar';
import { PresensiSaveBar } from '@/components/presensi/PresensiSaveBar';
import { PresensiSessionBanner } from '@/components/presensi/PresensiSessionBanner';
import { PresensiSessionBar } from '@/components/presensi/PresensiSessionBar';
import { countPresensiStatuses, presensiPercent } from '@/components/presensi/presensiStatusStyles';
import { PresensiSupportCards } from '@/components/presensi/PresensiSupportCards';
import { PresensiToast } from '@/components/presensi/PresensiToast';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Env } from '@/libs/Env';
import {
  AUTH_QUERY_KEY,
  createSession,
  getApprovedLetters,
  getClasses,
  getLetterStudents,
  getSession,
  lockAttendanceSession,
  recordAttendances,
  submitLetter,
  toPresensiStudent,
  withAttendanceEdit,
  withAttendanceNote,
} from '@/services/presensiApi';
import type {
  AttendanceDraft,
  AttendanceInput,
  LetterRecord,
  LetterStudent,
  SessionDetail,
} from '@/services/presensiApi';
import type { PresensiFilter, PresensiStatus, PresensiStudent } from '@/types/presensi';

const ROSTER_PAGE_SIZE = 10;
const TOAST_DURATION_MS = 3500;
const CLASSES_QUERY_KEY = ['presensi', 'classes'] as const;
const SESSION_QUERY_KEY = ['presensi', 'session'] as const;
type SessionQueryKey = readonly [...typeof SESSION_QUERY_KEY, number, string];
type NoteRequest = { ordinal: number; studentId: string };

/**
 * Keep roster rows that match the active status filter and search text.
 *
 * @param entries - Numbered roster entries.
 * @param filter - Selected status filter chip.
 * @param query - Lower-cased search text.
 * @returns Matching entries in class-number order.
 */
function filterEntries(
  entries: PresensiRosterEntry[],
  filter: PresensiFilter,
  query: string,
): PresensiRosterEntry[] {
  return entries.filter((entry) => {
    const matchesStatus =
      filter === 'all' ||
      (filter === 'unrecorded' && entry.student.status === 'none') ||
      entry.student.status === filter;
    const haystack = `${entry.student.name.toLowerCase()} ${entry.student.nisn}`;

    return matchesStatus && (query === '' || haystack.includes(query));
  });
}

/**
 * Apply the selected sort order to the filtered entries.
 *
 * @param entries - Already filtered entries.
 * @param sortOption - Selected sort control value.
 * @returns Sorted copy of the entries.
 */
function sortEntries(entries: PresensiRosterEntry[], sortOption: PresensiSortOption) {
  if (sortOption === 'unrecorded') {
    return entries.toSorted((left, right) => {
      const leftPending = left.student.status === 'none' ? 0 : 1;
      const rightPending = right.student.status === 'none' ? 0 : 1;

      return leftPending - rightPending || left.ordinal - right.ordinal;
    });
  }

  if (sortOption === 'abjad') {
    return entries.toSorted((left, right) => left.student.name.localeCompare(right.student.name));
  }

  if (sortOption === 'nisn') {
    return entries.toSorted((left, right) => left.student.nisn.localeCompare(right.student.nisn));
  }

  return entries.toSorted((left, right) => left.ordinal - right.ordinal);
}

/**
 * Open the session of one class on one date. POST /v1/attendance-sessions is idempotent: it returns
 * the session that already matches class and date, so create-then-read always lands on the saved one.
 *
 * @param input - Chosen class id and tanggal as YYYY-MM-DD.
 * @returns The session with its roster and saved statuses.
 * @throws {PresensiApiError} When the backend call fails.
 */
async function openSession(input: { classId: number; tanggal: string }): Promise<SessionDetail> {
  const session = await createSession({ class_id: input.classId, tanggal: input.tanggal });

  return await getSession(session.id);
}

/**
 * Collect the statuses the server already holds for a roster, keyed by student id. Used as the
 * pre-test baseline the demo reset restores to.
 *
 * @param attendances - Roster rows of a session detail.
 * @returns Map of student id to its saved status, skipping students not yet recorded.
 */
function collectSavedStatuses(attendances: SessionDetail['attendances']) {
  const statuses: Record<string, Exclude<PresensiStatus, 'none'>> = {};

  for (const attendance of attendances) {
    if (attendance.status !== null) {
      statuses[String(attendance.student_id)] = attendance.status;
    }
  }

  return statuses;
}

const DEMO_SNAPSHOT_PREFIX = 'ifter.demo-snapshot.';

/**
 * Read the demo baseline written to the browser on first load, so a refresh cannot silently move
 * the reset target onto statuses the tester just saved.
 *
 * @param storageKey - Per class and date localStorage key.
 * @returns Saved statuses keyed by student id, or an empty map when absent or unreadable.
 */
function readDemoSnapshot(storageKey: string): Record<string, Exclude<PresensiStatus, 'none'>> {
  try {
    const raw = localStorage.getItem(storageKey);

    const saved: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) {
      return {};
    }
    const statuses: Record<string, Exclude<PresensiStatus, 'none'>> = {};
    for (const [id, value] of Object.entries(saved)) {
      const status: unknown = value;
      if (status === 'hadir' || status === 'sakit' || status === 'izin' || status === 'alpa') {
        statuses[id] = status;
      }
    }
    return statuses;
  } catch {
    return {};
  }
}

/**
 * Show pending edits, conflict recovery, and session finalization.
 *
 * @param props - Draft counts and finalization actions for the visible session.
 * @returns The controls for the visible editable session.
 */
function PresensiFinalizeButton(props: {
  canFinalize: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onFinalize: () => void;
}) {
  const t = useTranslations('PresensiPage');

  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogTrigger
        disabled={!props.canFinalize}
        title={props.canFinalize ? undefined : t('finalize_hint')}
        render={
          <button
            aria-label={t('finalize_title')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-white/5 px-4 py-2.5 font-label-md text-label-md font-semibold text-white transition-all hover:bg-white/10 disabled:pointer-events-none disabled:opacity-40"
            type="button"
          />
        }
      >
        <span className="material-symbols-outlined text-[18px] text-amber-gold">lock</span>
        <span>{t('finalize_title')}</span>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('finalize_title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('finalize_confirm')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('finalize_cancel')}</AlertDialogCancel>
          <Button
            className="bg-pine-deep text-white hover:bg-pine-hover"
            onClick={props.onFinalize}
            type="button"
          >
            {t('finalize_title')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function PresensiDraftControls(props: {
  conflicts: number;
  pending: number;
  onReview: () => void;
}) {
  const t = useTranslations('PresensiPage');

  if (props.pending === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-card px-4 py-2.5">
      <p className="text-sm text-text-muted">{t('pending_draft', { count: props.pending })}</p>
      {props.conflicts > 0 && (
        <Button onClick={props.onReview} type="button" variant="outline">
          {t('review_conflicts', { count: props.conflicts })}
        </Button>
      )}
    </div>
  );
}

/**
 * Determine which actions are available given the draft and roster state.
 *
 * @param state - Lock, write, draft and roster state.
 * @returns Action availability.
 */
function attendanceActions(state: {
  conflicts: number;
  finalizing: boolean;
  locked: boolean;
  pending: number;
  saving: boolean;
  total: number;
  unrecorded: number;
}) {
  const editingDisabled = state.saving || state.finalizing || state.locked;
  const savingDisabled = editingDisabled || state.conflicts > 0;
  return {
    editingDisabled,
    finalize: !editingDisabled && state.pending === 0 && state.total > 0 && state.unrecorded === 0,
    markRemaining: !savingDisabled && state.unrecorded > 0,
    save: !savingDisabled && state.pending > 0,
  };
}

/**
 * Pick the class id to show: the teacher's choice, or the first assigned class.
 *
 * @param selected - Class id chosen in the switcher, 0 before any choice.
 * @param classes - Loaded class list.
 * @returns Effective class id.
 */
function resolveClassId(
  selected: number,
  classes: readonly { id: number }[] | undefined,
): number {
  return selected === 0 ? (classes?.[0]?.id ?? 0) : selected;
}

/**
 * Resolve the student, approved letter and homeroom permission for an open note dialog.
 *
 * @param input - Pending note request, roster, approved letters, class id and date.
 * @returns Dialog data, or null when the requested student is no longer in the roster.
 */
function resolveNoteDialog(input: {
  classId: number;
  date: string;
  letters: readonly [LetterRecord[], LetterStudent[]] | undefined;
  request: NoteRequest | null;
  students: PresensiStudent[];
}): { canSubmit: boolean; letter: LetterRecord | null; request: NoteRequest; student: PresensiStudent } | null {
  if (input.request === null) {
    return null;
  }
  const student = input.students.find((entry) => entry.id === input.request?.studentId);
  if (student === undefined) {
    return null;
  }
  const [letters = [], homeroomStudents = []] = input.letters ?? [];
  const studentId = Number(student.id);

  return {
    canSubmit: homeroomStudents.some(
      (entry) => entry.class_id === input.classId && entry.student_id === studentId,
    ),
    letter: findApprovedLetter({
      classId: input.classId,
      date: input.date,
      letters,
      studentId,
    }),
    request: input.request,
    student,
  };
}

/**
 * Interactive Attendly daily attendance workspace, read from and written to the Go backend. Status
 * edits stay local until the teacher saves, so one screen rebuilds the roster from the session
 * detail plus the pending edits.
 *
 * @returns Full attendance page body.
 */
export function PresensiWorkspace() {
  const t = useTranslations('PresensiPage');
  const queryClient = useQueryClient();
  const demoMode = Env.NEXT_PUBLIC_DEMO_MODE === 'true';
  // shortcut: PUT cannot unset a row, so students that were blank at snapshot time stay marked once saved.
  // shortcut: id 0 never leaves the browser — every read stays disabled until a class is picked.
  const [classId, setClassId] = useState(0);
  const today = periodSelectionForDate();
  const [academicYear, setAcademicYear] = useState(today.academicYear);
  const [semester, setSemester] = useState(today.semester);
  const [month, setMonth] = useState(today.month);
  const [day, setDay] = useState(today.day);
  const tanggal = periodDateValue(academicYear, semester, month, day);
  const [drafts, setDrafts] = useState<Record<string, AttendanceDraft>>({});
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<PresensiFilter>('all');
  const [sortOption, setSortOption] = useState<PresensiSortOption>('nomor');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState<{ title: string; description: string } | null>(null);
  const [noteRequest, setNoteRequest] = useState<NoteRequest | null>(null);

  const presentToast = (title: string, description: string) => {
    setToast({ title, description });
    setTimeout(() => {
      setToast(null);
    }, TOAST_DURATION_MS);
  };

  // A 401 means the passthrough already dropped the cookie, so only the sign-in gate is re-read.
  const guard = async <loaded,>(read: Promise<loaded>): Promise<loaded> => {
    try {
      return await read;
    } catch (error) {
      if (isUnauthorized(error)) {
        void queryClient.invalidateQueries({ queryKey: AUTH_QUERY_KEY });
      }

      throw error;
    }
  };

  const resetSessionSelection = () => {
    setNoteRequest(null);
    setFinalizeOpen(false);
    setPage(1);
  };

  const handleClassChange = (nextClassId: number) => {
    setClassId(nextClassId);
    resetSessionSelection();
  };

  const handleSemesterChange = (nextSemester: PresensiSemester) => {
    setSemester(nextSemester);
    const firstMonth = semesterMonths(nextSemester)[0] ?? 7;
    setMonth(firstMonth);
    const year = semesterCalendarYear(academicYear, nextSemester);
    setDay((current) => Math.min(current, daysInMonth(year, firstMonth)));
    resetSessionSelection();
  };

  const handleDateSelect = (date: Date) => {
    setMonth(date.getMonth() + 1);
    setDay(date.getDate());
    resetSessionSelection();
  };

  const handleAcademicYearChange = (nextYear: number) => {
    setAcademicYear(nextYear);
    const year = semesterCalendarYear(nextYear, semester);
    setDay((current) => Math.min(current, daysInMonth(year, month)));
    resetSessionSelection();
  };

  const handleResetToToday = () => {
    const now = periodSelectionForDate();
    setAcademicYear(now.academicYear);
    setSemester(now.semester);
    setMonth(now.month);
    setDay(now.day);
    resetSessionSelection();
  };

  const periodFilterProps = {
    academicYear,
    day,
    month,
    onAcademicYearChange: handleAcademicYearChange,
    isToday:
      semester === today.semester &&
      tanggal === periodDateValue(today.academicYear, today.semester, today.month, today.day),
    onDateSelect: handleDateSelect,
    onResetToToday: handleResetToToday,
    onSemesterChange: handleSemesterChange,
    semester,
  };

  const classes = useQuery({
    queryFn: async () => await guard(getClasses(true)),
    queryKey: CLASSES_QUERY_KEY,
  });
  const selectedClassId = resolveClassId(classId, classes.data);
  const draftKey = `${selectedClassId}:${tanggal}`;
  const draft = drafts[draftKey] ?? {};
  const demoSnapshotKey = `${DEMO_SNAPSHOT_PREFIX}${draftKey}`;
  const sessionQueryKey: SessionQueryKey = [...SESSION_QUERY_KEY, selectedClassId, tanggal];

  const session = useQuery({
    enabled: selectedClassId > 0,
    queryFn: async () => {
      const detail = await guard(openSession({ classId: selectedClassId, tanggal }));

      if (demoMode && localStorage.getItem(demoSnapshotKey) === null) {
        localStorage.setItem(
          demoSnapshotKey,
          JSON.stringify(collectSavedStatuses(detail.attendances)),
        );
      }

      return detail;
    },
    queryKey: sessionQueryKey,
  });

  const letters = useQuery({
    enabled: selectedClassId > 0,
    queryFn: async () => await guard(Promise.all([getApprovedLetters(), getLetterStudents()])),
    queryKey: ['letters', 'presensi', selectedClassId, tanggal],
  });

  const save = useMutation({
    mutationFn: async (input: {
      attendances: AttendanceInput[];
      draftKey: string;
      queryKey: SessionQueryKey;
      sessionId: number;
    }) => await guard(recordAttendances(input.sessionId, input.attendances)),
    onError: (error, input) => {
      void queryClient.invalidateQueries({ queryKey: input.queryKey });
      presentToast(t('toast_failed_title'), t(presensiErrorKey(error)));
    },
    onSuccess: (detail, input) => {
      queryClient.setQueryData(input.queryKey, detail);
      setDrafts((current) => ({
        ...current,
        [input.draftKey]: Object.fromEntries(
          Object.entries(current[input.draftKey] ?? {}).filter(
            ([, entry]) => !input.attendances.includes(entry),
          ),
        ),
      }));
      presentToast(t('toast_draft_title'), t('toast_draft_description'));
    },
  });

  const finalize = useMutation({
    mutationFn: async (input: { queryKey: SessionQueryKey; sessionId: number }) =>
      await guard(lockAttendanceSession(input.sessionId)),
    onError: (error, input) => {
      void queryClient.invalidateQueries({ queryKey: input.queryKey });
      presentToast(t('toast_failed_title'), t(presensiErrorKey(error)));
    },
    onSuccess: (locked, input) => {
      queryClient.setQueryData<SessionDetail>(input.queryKey, (data) =>
        data === undefined ? data : { ...data, session: locked },
      );
      presentToast(t('finalize_title'), t('locked_notice'));
    },
  });

  if (classes.isPending) {
    return <PresensiNotice state="loading" text={t('loading_classes')} />;
  }

  if (classes.error !== null) {
    return (
      <PresensiNotice
        state="error"
        text={t('load_failed', { reason: t(presensiErrorKey(classes.error)) })}
      />
    );
  }

  const activeClass = classes.data.find((record) => record.id === selectedClassId);

  if (activeClass === undefined) {
    return <PresensiNotice state="empty" text={t('classes_empty')} />;
  }

  if (session.data === undefined) {
    if (session.error === null) {
      return <PresensiNotice state="loading" text={t('loading_session')} />;
    }
    // The class switcher stays mounted so a forbidden or missing session is not a dead end.
    return (
      <div className="flex w-full flex-col">
        <div className="flex w-full flex-col gap-space-lg">
          <PresensiSessionBar
            classes={classes.data}
            classId={selectedClassId}
            onClassChange={handleClassChange}
            progressPercent={0}
          />
          <PresensiPeriodFilter {...periodFilterProps} />
          <PresensiNotice
            state="error"
            text={t('load_failed', { reason: t(presensiErrorKey(session.error)) })}
          />
        </div>
      </div>
    );
  }

  const roster = session.data.attendances;
  const students = roster.map((row) => {
    const student = toPresensiStudent(row);
    const edit = draft[student.id];
    return edit === undefined ? student : { ...student, status: edit.status };
  });
  const counts = countPresensiStatuses(students);
  const progressPercent = Math.round(Number(presensiPercent(counts.recorded, counts.total)));
  const currentSession = session.data.session;
  const locked = currentSession.is_locked;
  const pendingCount = Object.keys(draft).length;
  const conflicts = new Set(
    roster
      .filter((row) => {
        const edit = draft[String(row.student_id)];
        return edit !== undefined && edit.revision !== row.revision;
      })
      .map((row) => String(row.student_id)),
  );
  const actions = attendanceActions({
    conflicts: conflicts.size,
    finalizing: finalize.isPending,
    locked,
    pending: pendingCount,
    saving: save.isPending,
    total: counts.total,
    unrecorded: counts.unrecorded,
  });
  const unrecordedIds = students
    .filter((student) => student.status === 'none')
    .map((student) => student.id);

  const entries = sortEntries(
    filterEntries(
      students.map((student, index) => ({ student, ordinal: index + 1 })),
      activeFilter,
      searchQuery.toLowerCase().trim(),
    ),
    sortOption,
  );
  const pageCount = Math.max(1, Math.ceil(entries.length / ROSTER_PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleEntries = entries.slice(
    (currentPage - 1) * ROSTER_PAGE_SIZE,
    currentPage * ROSTER_PAGE_SIZE,
  );

  const handleStatusChange = (id: string, status: Exclude<PresensiStatus, 'none'>) => {
    const row = roster.find((entry) => String(entry.student_id) === id);
    if (row === undefined || actions.editingDisabled) {
      return;
    }
    setDrafts((current) => ({
      ...current,
      [draftKey]: withAttendanceEdit({ draft: current[draftKey] ?? {}, row, status }),
    }));
  };

  const markRemaining = () => {
    let next = draft;
    for (const row of roster) {
      if (row.status === null && next[String(row.student_id)] === undefined) {
        next = withAttendanceEdit({ draft: next, row, status: 'hadir' });
      }
    }
    return next;
  };

  const handleMarkRemainingPresent = () => {
    if (actions.editingDisabled) {
      return;
    }
    setDrafts((current) => ({ ...current, [draftKey]: markRemaining() }));
    presentToast(
      t('toast_marked_title'),
      t('toast_marked_description', { count: unrecordedIds.length }),
    );
  };

  const submitDraft = (pending: AttendanceDraft) => {
    const attendances = Object.values(pending);
    if (attendances.length === 0) {
      presentToast(t('toast_nothing_title'), t('toast_nothing_description'));
      return;
    }

    save.mutate({ attendances, draftKey, queryKey: sessionQueryKey, sessionId: currentSession.id });
  };

  const handleMarkRemainingAndSave = () => {
    const marked = markRemaining();
    setDrafts((current) => ({ ...current, [draftKey]: marked }));
    submitDraft(marked);
  };

  const handleFocusUnrecorded = () => {
    setActiveFilter('unrecorded');
    setPage(1);
    document
      .querySelector('#presensi-roster')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDemoReset = () => {
    const saved = readDemoSnapshot(demoSnapshotKey);
    let restored: AttendanceDraft = {};
    for (const row of roster) {
      const status = saved[String(row.student_id)];
      if (status !== undefined) {
        restored = withAttendanceEdit({ draft: restored, row, status });
      }
    }
    setDrafts((current) => ({ ...current, [draftKey]: restored }));

    if (Object.keys(restored).length === 0) {
      presentToast(t('demo_reset_label'), t('demo_reset_empty_description'));
      return;
    }

    submitDraft(restored);
  };

  const handleDemoCapture = () => {
    localStorage.setItem(demoSnapshotKey, JSON.stringify(collectSavedStatuses(roster)));
    presentToast(t('demo_capture_label'), t('demo_capture_description'));
  };

  const noteDialog = resolveNoteDialog({
    classId: activeClass.id,
    date: tanggal,
    letters: letters.data,
    request: noteRequest,
    students,
  });

  return (
    <div className="flex w-full flex-col">
      <div className="flex w-full flex-col gap-space-lg">
        {demoMode ? (
          <div className="flex items-center justify-between gap-4 rounded-xl border border-dashed border-amber-gold bg-amber-surface px-4 py-2.5">
            <span className="font-caption text-caption text-amber-dark">{t('demo_mode_hint')}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                aria-label={t('demo_capture_label')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-gold/60 bg-transparent px-2.5 py-1.5 font-label-md text-label-md font-semibold text-amber-dark transition-all hover:bg-amber-gold/20 active:scale-[0.98]"
                onClick={handleDemoCapture}
                type="button"
              >
                <MaterialIcon className="text-[16px]" name="push_pin" />
                <span>{t('demo_capture_label')}</span>
              </button>
              <button
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-gold bg-surface-card px-3 py-1.5 font-label-md text-label-md font-semibold text-amber-dark transition-all hover:bg-amber-gold/20 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50"
                disabled={actions.editingDisabled}
                onClick={handleDemoReset}
                type="button"
              >
                <MaterialIcon className="text-[16px]" name="restart_alt" />
                <span>{t('demo_reset_label')}</span>
              </button>
            </div>
          </div>
        ) : null}
        <PresensiSessionBar
          classes={classes.data}
          classId={selectedClassId}
          onClassChange={handleClassChange}
          progressPercent={progressPercent}
        />
        <PresensiClassHero
          {...periodFilterProps}
          locked={locked}
          namaKelas={activeClass.nama_kelas}
          onMarkRemainingPresent={handleMarkRemainingPresent}
          progressPercent={progressPercent}
          recorded={counts.recorded}
          total={counts.total}
          waliKelas={activeClass.wali_kelas}
        />
        {locked ? (
          <PresensiNotice state="locked" text={t('locked_notice')} />
        ) : (
          <PresensiSessionBanner
            saved={roster.some((row) => toPresensiStudent(row).status !== 'none')}
            savedAt={currentSession.created_at}
            onFocusUnrecorded={handleFocusUnrecorded}
            onMarkRemainingPresent={handleMarkRemainingPresent}
            progressPercent={progressPercent}
            recorded={counts.recorded}
            total={counts.total}
            unrecorded={counts.unrecorded}
          />
        )}
        <PresensiDraftControls
          conflicts={conflicts.size}
          onReview={() => {
            setDrafts((current) => ({
              ...current,
              [draftKey]: Object.fromEntries(
                Object.entries(current[draftKey] ?? {}).filter(([id]) => !conflicts.has(id)),
              ),
            }));
          }}
          pending={pendingCount}
        />
        <PresensiMetricGrid counts={counts} onFilterUnrecorded={handleFocusUnrecorded} />
        <PresensiProgressBarRow counts={counts} />
        <PresensiRosterToolbar
          activeFilter={activeFilter}
          counts={counts}
          onFilterChange={(filter) => {
            setActiveFilter(filter);
          }}
          onSearchChange={(query) => {
            setSearchQuery(query);
          }}
          onSortChange={setSortOption}
          searchQuery={searchQuery}
          sortOption={sortOption}
        />
        <div id="presensi-roster">
          <PresensiRosterList
            disabled={actions.editingDisabled}
            entries={visibleEntries}
            onPageChange={setPage}
            onOpenNote={(student, ordinal) => {
              setNoteRequest({ ordinal, studentId: student.id });
            }}
            onStatusChange={handleStatusChange}
            page={currentPage}
            pageCount={pageCount}
            rosterTotal={counts.total}
            visibleCount={visibleEntries.length}
          />
        </div>
        <PresensiSupportCards unrecorded={counts.unrecorded} />
      </div>

      {!locked && (
        <PresensiSaveBar
          disabled={!actions.save}
          finalizeAction={
            <PresensiFinalizeButton
              canFinalize={actions.finalize}
              onFinalize={() => {
                setFinalizeOpen(false);
                finalize.mutate({ queryKey: sessionQueryKey, sessionId: currentSession.id });
              }}
              onOpenChange={setFinalizeOpen}
              open={finalizeOpen}
            />
          }
          markRemainingDisabled={!actions.markRemaining}
          onMarkRemainingAndSave={handleMarkRemainingAndSave}
          onSaveDraft={() => {
            submitDraft(draft);
          }}
          recorded={counts.recorded}
          saving={save.isPending}
          total={counts.total}
          unrecorded={counts.unrecorded}
        />
      )}

      <PresensiToast
        description={toast?.description ?? ''}
        title={toast?.title ?? ''}
        visible={toast !== null}
      />

      {noteDialog === null ? null : (
        <PresensiDispensationModal
          canSubmit={!actions.editingDisabled && noteDialog.canSubmit}
          className={activeClass.nama_kelas}
          date={tanggal}
          existingLetter={noteDialog.letter}
          key={noteDialog.student.id}
          lettersError={letters.isError}
          lettersLoading={letters.isPending}
          onCategoryChange={(category) => {
            handleStatusChange(noteDialog.student.id, category);
          }}
          onClose={() => {
            setNoteRequest(null);
          }}
          onSaveNote={(note) => {
            const row = roster.find((entry) => String(entry.student_id) === noteDialog.student.id);
            if (row === undefined || actions.editingDisabled) {
              return;
            }
            setNoteRequest(null);
            const updatedDraft = withAttendanceNote({
              draft,
              note,
              row,
              status: noteDialog.student.status === 'none' ? undefined : noteDialog.student.status,
            });
            const entry = updatedDraft[noteDialog.student.id];
            setDrafts((current) => ({ ...current, [draftKey]: updatedDraft }));
            if (entry !== undefined) {
              save.mutate({
                attendances: [entry],
                draftKey,
                queryKey: sessionQueryKey,
                sessionId: currentSession.id,
              });
            }
          }}
          onSubmit={async ({ draft: letterDraft, document, requestId, signal }) => {
            const saved = await guard(
              submitLetter(
                {
                  category: letterDraft.category,
                  class_id: activeClass.id,
                  document,
                  ends_on: letterDraft.endDate,
                  filename: letterDraft.document?.name ?? '',
                  note: letterDraft.note,
                  request_id: requestId,
                  starts_on: letterDraft.startDate,
                  student_id: Number(noteDialog.student.id),
                },
                signal,
              ),
            );
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['letters'] }),
              queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
            ]);
            return saved;
          }}
          ordinal={noteDialog.request.ordinal}
          student={noteDialog.student}
        />
      )}
    </div>
  );
}
