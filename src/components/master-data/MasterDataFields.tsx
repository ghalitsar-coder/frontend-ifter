import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { MASTER_DATA_QUERY_KEY } from '@/services/masterDataApi';
import { PresensiApiError } from '@/services/presensiApi';

const fieldClass =
  'mt-1 block h-10 w-full rounded-lg border border-border-control bg-surface px-3 text-sm';

export type MasterOption = { value: number | string; label: string };

export function MasterField(props: { label: string } & React.ComponentProps<'input'>) {
  const { label, ...inputProps } = props;
  return (
    <label className="block text-sm font-medium text-text-primary">
      {label}
      <input {...inputProps} className={fieldClass} />
    </label>
  );
}

export function MasterSelect(props: {
  label: string;
  name: string;
  options: MasterOption[];
  onChange?: (value: string) => void;
}) {
  const t = useTranslations('MasterDataPage');
  return (
    <label className="block text-sm font-medium text-text-primary">
      {props.label}
      <select
        className={fieldClass}
        name={props.name}
        defaultValue=""
        required
        onChange={(event) => props.onChange?.(event.currentTarget.value)}
      >
        <option value="" disabled={!props.onChange}>
          {t('choose')}
        </option>
        {props.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MasterPanel(props: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={props.id}
      aria-labelledby={`${props.id}-title`}
      className="scroll-mt-24 space-y-4 rounded-2xl border border-border-subtle bg-surface-card p-4 shadow-sm sm:p-5"
    >
      <h2 id={`${props.id}-title`} className="text-lg font-bold text-pine-deep">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

export function MasterList(props: { empty: boolean; children: React.ReactNode }) {
  const t = useTranslations('MasterDataPage');
  return props.empty ? (
    <p className="rounded-xl bg-canvas-base px-3 py-2.5 text-sm text-text-muted">{t('empty')}</p>
  ) : (
    <ul className="max-h-72 divide-y divide-border-subtle overflow-auto rounded-xl border border-border-subtle bg-canvas-base">
      {props.children}
    </ul>
  );
}

export function MasterItem(props: {
  title: React.ReactNode;
  details?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
      <div className="min-w-0 wrap-anywhere">
        <span className="font-semibold text-text-primary">{props.title}</span>
        {props.details ? <p className="text-xs text-text-muted">{props.details}</p> : null}
      </div>
      {props.action}
    </li>
  );
}

export function MasterForm(props: {
  label: string;
  action: (data: FormData) => Promise<unknown>;
  children?: React.ReactNode;
  blocked?: string;
  compact?: boolean;
  conflictMessage?: string;
  onSaved?: () => void;
}) {
  const t = useTranslations('MasterDataPage');
  const queryClient = useQueryClient();
  const router = useRouter();
  const sending = useRef(false);
  const [status, setStatus] = useState<'idle' | 'pending' | 'saved' | 'error'>('idle');
  const [errorText, setErrorText] = useState('');

  const submit = async (event: React.SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (sending.current || props.blocked) {
      return;
    }
    const form = event.currentTarget;
    const data = new FormData(form);
    sending.current = true;
    setStatus('pending');
    try {
      await props.action(data);
      form.reset();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: MASTER_DATA_QUERY_KEY }),
        queryClient.invalidateQueries({ queryKey: ['presensi', 'classes'] }),
      ]);
      router.refresh();
      setStatus('saved');
      props.onSaved?.();
    } catch (error) {
      let message = t('save_failed');
      if (error instanceof PresensiApiError) {
        if (error.code === 'password_mismatch') {
          message = t('reset_password_mismatch');
        } else if (error.status === 409) {
          message = props.conflictMessage ?? t('conflict');
        } else if (error.status === 401 || error.status === 403) {
          message = t('session_failed');
        } else if (error.status === 422 || error.status === 400) {
          message = t('invalid_input');
        }
      }
      setErrorText(message);
      if (error instanceof PresensiApiError && error.status === 409) {
        await queryClient.invalidateQueries({ queryKey: MASTER_DATA_QUERY_KEY });
      }
      setStatus('error');
    } finally {
      sending.current = false;
    }
  };

  return (
    <form
      className={
        props.compact ? 'space-y-1' : 'space-y-2 rounded-xl border border-border-subtle p-3'
      }
      onSubmit={(event) => {
        void submit(event);
      }}
      aria-busy={status === 'pending'}
    >
      <fieldset
        className={props.compact ? '' : 'space-y-3'}
        disabled={status === 'pending' || Boolean(props.blocked)}
      >
        {props.children}
        <Button className="bg-pine-deep text-on-primary hover:bg-pine-hover" type="submit">
          {status === 'pending' ? t('saving') : props.label}
        </Button>
      </fieldset>
      {props.blocked ? <p className="text-xs text-text-muted">{props.blocked}</p> : null}
      {status === 'error' ? (
        <p className="text-sm text-error" role="alert">
          {errorText}
        </p>
      ) : null}
      {status === 'saved' && !props.compact ? (
        <output className="block text-sm text-pine-deep">{t('saved')}</output>
      ) : null}
    </form>
  );
}

export function masterText(data: FormData, name: string) {
  const value = data.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export function masterId(data: FormData, name: string) {
  const id = Number(masterText(data, name));
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new PresensiApiError({ code: 'invalid_request', message: 'required ID', status: 422 });
  }
  return id;
}
