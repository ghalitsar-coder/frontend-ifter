'use client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { operation } from './api';

type Student = { student_id: number; class_id: number; nama: string; nama_kelas: string };
type Letter = {
  id: number;
  student_name: string;
  class_name: string;
  category: string;
  starts_on: string;
  ends_on: string;
  note: string;
  status: string;
  decision_reason: string | null;
};
type Page = { items: Letter[]; next_before_id: number | null };
async function readDocument(file: File, errorMessage: string): Promise<string> {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCodePoint(byte)).join(''));
  } catch {
    throw new Error(errorMessage);
  }
}
function LetterRow({
  letter,
  teacher,
  refresh,
}: {
  letter: Letter;
  teacher: boolean;
  refresh: () => Promise<unknown>;
}) {
  const t = useTranslations('SchoolLettersPage');
  const [reason, setReason] = useState('');
  const decide = useMutation({
    mutationFn: async (status: string) =>
      await operation(`letters/${letter.id}/decision`, 'PUT', { status, reason }),
    onSuccess: refresh,
  });
  const download = useMutation({
    mutationFn: async () => {
      const doc = await operation<{ filename: string; content: string; mime_type: string }>(
        `letters/${letter.id}/document`,
      );
      const link = document.createElement('a');
      const url = URL.createObjectURL(
        new Blob([Uint8Array.from(atob(doc.content), (c) => c.codePointAt(0) ?? 0)], {
          type: doc.mime_type,
        }),
      );
      link.href = url;
      link.download = doc.filename;
      link.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    },
  });
  return (
    <article className="space-y-2 rounded-lg border p-3">
      <strong>
        {letter.student_name} - {letter.class_name}
      </strong>
      <p>
        {t('record_period', {
          category: letter.category === 'sakit' ? t('category_sick') : t('category_leave'),
          from: letter.starts_on,
          to: letter.ends_on,
        })}
      </p>
      <p>{letter.note}</p>
      <p>{letter.decision_reason}</p>
      <button
        disabled={download.isPending}
        onClick={() => {
          download.mutate();
        }}
        type="button"
      >
        {t('download')}
      </button>
      {teacher && letter.status === 'pending' && (
        <div className="flex gap-3">
          <label>
            {t('reason')}{' '}
            <input
              value={reason}
              maxLength={1000}
              onChange={(e) => {
                setReason(e.target.value);
              }}
            />
          </label>
          <button
            disabled={decide.isPending}
            onClick={() => {
              decide.mutate('approved');
            }}
            type="button"
          >
            {t('approve')}
          </button>
          <button
            disabled={decide.isPending || !reason.trim()}
            onClick={() => {
              decide.mutate('rejected');
            }}
            type="button"
          >
            {t('reject')}
          </button>
        </div>
      )}
      {(decide.error ?? download.error) && (
        <p role="alert">{(decide.error ?? download.error)?.message}</p>
      )}
    </article>
  );
}

export function SchoolLetters({
  roles,
  schoolId,
  accountId,
}: {
  roles: string[];
  schoolId?: number;
  accountId?: string;
}) {
  const t = useTranslations('SchoolLettersPage');
  const teacher = roles.includes('guru');
  const [status, setStatus] = useState('approved');
  const [before, setBefore] = useState<number[]>([0]);
  const cursor = before.at(-1) ?? 0;
  const client = useQueryClient();
  const form = useRef<HTMLFormElement>(null);
  const key = useRef('');
  const students = useQuery({
    queryKey: ['letter-students', schoolId, accountId],
    enabled: teacher,
    queryFn: async () => await operation<Student[]>('letters/students'),
  });
  const list = useQuery({
    queryKey: ['letters', schoolId, accountId, status, cursor],
    queryFn: async () =>
      await operation<Page>(`letters?status=${status}${cursor ? `&before=${cursor}` : ''}`),
  });
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['letters', schoolId] }),
      client.invalidateQueries({ queryKey: ['presensi', 'session'] }),
    ]);
  };
  const submit = useMutation({
    mutationFn: async (data: FormData) => {
      const file = data.get('file');
      if (!(file instanceof File) || file.size === 0 || file.size > 524_288) {
        throw new Error(t('invalid_document'));
      }
      const student = students.data?.find((st) => String(st.student_id) === data.get('student'));
      if (!student) {
        throw new Error(t('invalid_student'));
      }
      key.current ||= crypto.randomUUID();
      return await operation('letters', 'POST', {
        class_id: student.class_id,
        student_id: student.student_id,
        request_id: key.current,
        category: data.get('category'),
        starts_on: data.get('start'),
        ends_on: data.get('end'),
        note: data.get('note'),
        filename: file.name,
        document: await readDocument(file, t('unreadable_document')),
      });
    },
    onSuccess: async () => {
      key.current = '';
      form.current?.reset();
      setStatus('approved');
      setBefore([0]);
      await refresh();
    },
  });
  return (
    <section className="space-y-5 p-6">
      <h1 className="text-2xl font-bold">{t('title')}</h1>
      {teacher && (
        <form
          ref={form}
          className="grid max-w-xl gap-3 rounded-lg border p-4"
          onChange={() => {
            key.current = '';
            submit.reset();
          }}
          onSubmit={(e) => {
            e.preventDefault();
            submit.mutate(new FormData(e.currentTarget));
          }}
        >
          <h2>{t('record')}</h2>
          <fieldset disabled={submit.isPending} className="grid gap-3">
            <label>
              {t('student')}{' '}
              <select required name="student">
                <option value="">{t('select_student')}</option>
                {students.data?.map((st) => (
                  <option key={st.student_id} value={st.student_id}>
                    {st.nama_kelas} - {st.nama}
                  </option>
                ))}
              </select>
            </label>
            {students.isError && <p role="alert">{students.error.message}</p>}
            {students.isSuccess && !students.data.length && <p>{t('empty_students')}</p>}
            <label>
              {t('category')}{' '}
              <select name="category">
                <option value="izin">{t('category_leave')}</option>
                <option value="sakit">{t('category_sick')}</option>
              </select>
            </label>
            <label>
              {t('start')} <input required name="start" type="date" />
            </label>
            <label>
              {t('end')} <input required name="end" type="date" />
            </label>
            <label>
              {t('note')} <textarea name="note" maxLength={1000} />
            </label>
            <label>
              {t('attachment')}{' '}
              <input required name="file" type="file" accept=".pdf,.png,.jpg,.jpeg" />
            </label>
            <button disabled={!students.data?.length} type="submit">
              {t('submit')}
            </button>
          </fieldset>
          {submit.isError && <p role="alert">{submit.error.message}</p>}
          {submit.isSuccess && <output className="block">{t('submitted')}</output>}
        </form>
      )}
      <label>
        {t('status')}{' '}
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setBefore([0]);
          }}
        >
          <option value="pending">{t('status_pending')}</option>
          <option value="approved">{t('status_approved')}</option>
          <option value="rejected">{t('status_rejected')}</option>
        </select>
      </label>
      {list.isError && <p role="alert">{list.error.message}</p>}
      {list.isPending && <p>{t('loading')}</p>}
      {list.isSuccess &&
        list.data.items.map((letter) => (
          <LetterRow key={letter.id} letter={letter} teacher={teacher} refresh={refresh} />
        ))}
      {list.isSuccess && list.data.items.length === 0 && <p>{t('empty')}</p>}
      <button
        disabled={before.length === 1}
        onClick={() => {
          setBefore(before.slice(0, -1));
        }}
        type="button"
      >
        {t('previous')}
      </button>
      <button
        type="button"
        disabled={!list.data?.next_before_id}
        onClick={() => {
          if (list.data?.next_before_id) {
            setBefore([...before, list.data.next_before_id]);
          }
        }}
      >
        {t('next')}
      </button>
    </section>
  );
}
