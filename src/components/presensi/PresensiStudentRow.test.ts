import { describe, expect, it } from 'vitest';
import { resolveNoteAction } from '@/components/presensi/PresensiStudentRow';
import type { PresensiStudent } from '@/types/presensi';

function studentWith(values: Partial<PresensiStudent>): PresensiStudent {
  return {
    id: '1',
    initials: 'AB',
    name: 'Ada Byte',
    nisn: '001',
    status: 'none',
    ...values,
  };
}

describe(resolveNoteAction, () => {
  it('styles izin without a document like a permission note, not the mute default', () => {
    const action = resolveNoteAction(studentWith({ status: 'izin' }));

    expect(action.titleKey).toBe('note_permission_letter');
    expect(action.icon).toBe('military_tech');
    expect(action.buttonClass).toContain('bg-blue-50');
  });

  it('keeps the verified document variant when izin already has a file', () => {
    const action = resolveNoteAction(studentWith({ hasDocument: true, status: 'izin' }));

    expect(action.titleKey).toBe('note_document_verified');
    expect(action.icon).toBe('description');
  });
});
