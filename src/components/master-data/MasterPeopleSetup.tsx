import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import {
  MasterField,
  MasterForm,
  masterId,
  MasterItem,
  MasterList,
  MasterPanel,
  MasterSelect,
  masterText,
} from '@/components/master-data/MasterDataFields';
import { classOptions } from '@/components/master-data/masterDataOptions';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  createStaff,
  createStudent,
  resetStaffPassword,
  SCHOOL_STAFF_ROLES,
  setStudentEnrollment,
  updateStaffAccess,
} from '@/services/masterDataApi';
import type { MasterData, MasterStaff } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

export function MasterStudents(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const enrollmentSelection = useRef<{ id: number; classId: number | null } | null>(null);
  const classes = classOptions(props.data);
  const names = new Map(classes.map((item) => [item.value, item.label]));
  const activeStudents = props.data.students.filter((student) => student.is_active);
  const studentOptions = activeStudents.map((student) => ({
    value: student.id,
    label: `${student.nama} · ${names.get(student.class_id ?? 0) ?? t('not_enrolled')}`,
  }));
  let moveBlock;
  if (classes.length === 0) {
    moveBlock = t('need_class');
  } else if (activeStudents.length === 0) {
    moveBlock = t('need_student');
  }

  return (
    <MasterPanel id="students" title={t('students')}>
      <MasterList empty={props.data.students.length === 0}>
        {props.data.students.map((student) => (
          <MasterItem
            key={student.id}
            title={student.nama}
            details={[
              student.nis ? t('nis_value', { nis: student.nis }) : null,
              names.get(student.class_id ?? 0) ?? t('not_enrolled'),
              student.tgl_masuk,
              student.is_active ? null : t('inactive'),
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))}
      </MasterList>
      <MasterForm
        label={t('add_student')}
        blocked={classes.length === 0 ? t('need_class') : undefined}
        action={async (data) =>
          await createStudent({
            nis: masterText(data, 'nis'),
            nisn: masterText(data, 'nisn') || undefined,
            nama: masterText(data, 'nama'),
            jenis_kelamin: masterText(data, 'jenis_kelamin'),
            no_hp_ortu: masterText(data, 'no_hp_ortu') || undefined,
            class_id: masterId(data, 'class_id'),
            tgl_masuk: masterText(data, 'tgl_masuk'),
          })
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterField label={t('student_name')} name="nama" required maxLength={100} />
          <MasterSelect
            label={t('gender')}
            name="jenis_kelamin"
            options={[
              { value: 'L', label: t('male') },
              { value: 'P', label: t('female') },
            ]}
          />
          <MasterField label={t('nis')} name="nis" required maxLength={20} />
          <MasterField label={t('nisn')} name="nisn" maxLength={20} />
          <MasterField label={t('guardian_phone')} name="no_hp_ortu" type="tel" maxLength={20} />
          <MasterField label={t('enrollment_date')} name="tgl_masuk" type="date" required />
        </div>
        <MasterSelect label={t('class')} name="class_id" options={classes} />
      </MasterForm>
      <MasterForm
        label={t('save_enrollment')}
        blocked={moveBlock}
        action={async (data) => {
          const studentId = masterId(data, 'student_id');
          const student = enrollmentSelection.current;
          if (student?.id !== studentId) {
            throw new PresensiApiError({
              code: 'invalid_request',
              message: 'student selection required',
              status: 422,
            });
          }
          await setStudentEnrollment(studentId, {
            class_id: masterId(data, 'class_id'),
            expected_class_id: student.classId,
            tgl_masuk: masterText(data, 'tgl_masuk'),
          });
          enrollmentSelection.current = null;
        }}
      >
        <MasterSelect
          label={t('student')}
          name="student_id"
          options={studentOptions}
          onChange={(value) => {
            const student = activeStudents.find((item) => item.id === Number(value));
            enrollmentSelection.current = student
              ? { id: student.id, classId: student.class_id }
              : null;
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterSelect label={t('destination_class')} name="class_id" options={classes} />
          <MasterField label={t('enrollment_date')} name="tgl_masuk" type="date" required />
        </div>
      </MasterForm>
    </MasterPanel>
  );
}

function StaffPasswordReset(props: {
  staff: MasterStaff;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('MasterDataPage');
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          props.onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('reset_password_account', { name: props.staff.nama })}</DialogTitle>
          <DialogDescription>
            {t('reset_password_help', { username: props.staff.username })}
          </DialogDescription>
        </DialogHeader>
        <MasterForm
          label={t('reset_password_submit')}
          onSaved={props.onSaved}
          action={async (data) => {
            const password = data.get('password');
            if (typeof password !== 'string' || password !== data.get('repeat_password')) {
              throw new PresensiApiError({
                code: 'password_mismatch',
                message: 'passwords do not match',
                status: 422,
              });
            }
            await resetStaffPassword({
              staffId: props.staff.id,
              expectedAuthVersion: props.staff.auth_version,
              password,
            });
          }}
        >
          <MasterField
            label={t('reset_password_new')}
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
          <MasterField
            label={t('reset_password_confirm')}
            name="repeat_password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={72}
            required
          />
        </MasterForm>
      </DialogContent>
    </Dialog>
  );
}

function StaffAccessDialog(props: {
  staff: MasterStaff;
  roleLabels: Record<string, string>;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations('MasterDataPage');
  const [deactivate, setDeactivate] = useState(false);
  const [roles, setRoles] = useState(() =>
    SCHOOL_STAFF_ROLES.filter((role) => props.staff.roles.includes(role)),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          props.onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('manage_staff_access', { name: props.staff.nama })}</DialogTitle>
          <DialogDescription>
            {t('access_help', { username: props.staff.username })}
          </DialogDescription>
        </DialogHeader>
        <MasterForm
          label={t('save_staff_access')}
          blocked={!deactivate && roles.length === 0 ? t('select_roles') : undefined}
          onSaved={props.onSaved}
          action={async () =>
            await updateStaffAccess(props.staff, deactivate ? { deactivate: true } : { roles })
          }
        >
          <fieldset disabled={deactivate} className="grid gap-2">
            <legend>{t('select_roles')}</legend>
            {SCHOOL_STAFF_ROLES.map((role) => (
              <label key={role} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={roles.includes(role)}
                  onChange={(event) => {
                    const { checked } = event.currentTarget;
                    setRoles((current) =>
                      checked ? [...current, role] : current.filter((value) => value !== role),
                    );
                  }}
                />
                {props.roleLabels[role]}
              </label>
            ))}
          </fieldset>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={deactivate}
              onChange={(event) => {
                setDeactivate(event.currentTarget.checked);
              }}
            />
            {t('deactivate_staff')}
          </label>
        </MasterForm>
      </DialogContent>
    </Dialog>
  );
}

export function MasterStaffAccounts(props: { data: MasterData }) {
  const t = useTranslations('MasterDataPage');
  const [accessTarget, setAccessTarget] = useState<MasterStaff | null>(null);
  const [resetTarget, setResetTarget] = useState<MasterStaff | null>(null);
  const [resetNotice, setResetNotice] = useState<string>();
  const roleLabels: Record<string, string> = {
    admin: t('admin_role'),
    guru: t('teacher_role'),
    tu: t('tu_role'),
    kepala_sekolah: t('principal_role'),
    kesiswaan: t('discipline_role'),
  };
  return (
    <MasterPanel id="staff" title={t('staff')}>
      <MasterList empty={props.data.staff.length === 0}>
        {props.data.staff.map((staff) => (
          <MasterItem
            key={staff.id}
            title={staff.nama}
            details={[
              staff.username,
              ...staff.roles.map((role) => roleLabels[role] ?? role),
              staff.is_active ? null : t('inactive'),
            ]
              .filter(Boolean)
              .join(' · ')}
            action={
              staff.is_active &&
              Number.isSafeInteger(staff.auth_version) &&
              staff.auth_version > 0 &&
              staff.roles.length > 0 &&
              staff.roles.every((role) =>
                SCHOOL_STAFF_ROLES.some((allowed) => allowed === role),
              ) ? (
                <div className="flex flex-wrap gap-2">
                  <Button
                    aria-label={t('manage_staff_access', { name: staff.nama })}
                    onClick={() => {
                      setResetNotice(undefined);
                      setAccessTarget(staff);
                    }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {t('manage_access')}
                  </Button>
                  <Button
                    aria-label={t('reset_password_account', { name: staff.nama })}
                    onClick={() => {
                      setResetNotice(undefined);
                      setResetTarget(staff);
                    }}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    {t('reset_password')}
                  </Button>
                </div>
              ) : undefined
            }
          />
        ))}
      </MasterList>
      {resetNotice ? <output className="block text-sm text-pine-deep">{resetNotice}</output> : null}
      {accessTarget ? (
        <StaffAccessDialog
          key={accessTarget.id}
          staff={accessTarget}
          roleLabels={roleLabels}
          onClose={() => {
            setAccessTarget(null);
          }}
          onSaved={() => {
            setAccessTarget((current) => (current === accessTarget ? null : current));
            setResetNotice(t('staff_access_saved', { name: accessTarget.nama }));
          }}
        />
      ) : null}
      {resetTarget ? (
        <StaffPasswordReset
          key={resetTarget.id}
          staff={resetTarget}
          onClose={() => {
            setResetTarget((current) => (current === resetTarget ? null : current));
          }}
          onSaved={() => {
            setResetTarget((current) => (current === resetTarget ? null : current));
            setResetNotice(t('reset_password_saved', { name: resetTarget.nama }));
          }}
        />
      ) : null}
      <MasterForm
        label={t('add_staff')}
        action={async (data) => {
          const selected = data.getAll('roles');
          const roles = SCHOOL_STAFF_ROLES.filter((role) => selected.includes(role));
          const password = data.get('password');
          if (roles.length === 0 || typeof password !== 'string') {
            throw new PresensiApiError({
              code: 'invalid_request',
              message: 'roles and password required',
              status: 422,
            });
          }
          await createStaff({
            username: masterText(data, 'username'),
            password,
            roles,
            nama: masterText(data, 'nama'),
            nip: masterText(data, 'nip') || undefined,
            jabatan: masterText(data, 'jabatan') || undefined,
            no_hp: masterText(data, 'no_hp') || undefined,
          });
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <MasterField label={t('staff_name')} name="nama" required maxLength={100} />
          <MasterField
            label={t('username')}
            name="username"
            autoComplete="off"
            required
            maxLength={254}
          />
          <MasterField
            label={t('initial_password')}
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={72}
          />
          <MasterField label={t('nip')} name="nip" maxLength={30} />
          <MasterField label={t('job_title')} name="jabatan" maxLength={50} />
          <MasterField label={t('staff_phone')} name="no_hp" type="tel" maxLength={20} />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-text-primary">{t('select_roles')}</legend>
          <div className="grid gap-1 sm:grid-cols-2">
            {SCHOOL_STAFF_ROLES.map((role) => (
              <label key={role} className="flex items-center gap-2 text-sm text-text-primary">
                <input
                  type="checkbox"
                  name="roles"
                  value={role}
                  className="size-4 accent-pine-deep"
                />
                {roleLabels[role]}
              </label>
            ))}
          </div>
        </fieldset>
      </MasterForm>
    </MasterPanel>
  );
}
