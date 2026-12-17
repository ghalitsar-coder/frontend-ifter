import { describe, expect, it } from 'vitest';
import {
  canManageDiscipline,
  canManageRecaps,
  dashboardHrefForRoles,
  decodeBackendToken,
  isAllowedPage,
} from './DashboardAccess';

function encodeSegment(value: unknown): string {
  return btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function makeToken(claims: Record<string, unknown>): string {
  return `${encodeSegment({ alg: 'HS256' })}.${encodeSegment(claims)}.signature`;
}

const HOUR_MS = 3_600_000;

describe(decodeBackendToken, () => {
  it('reads school, roles and liveness from the JWT payload', () => {
    const token = makeToken({
      exp: Math.floor((Date.now() + HOUR_MS) / 1000),
      roles: ['guru'],
      school_id: 23,
    });

    expect(decodeBackendToken(token)).toStrictEqual({
      expired: false,
      roles: ['guru'],
      schoolId: 23,
    });
  });

  it.each([null, '23', 0, 1.5, -1])('ignores invalid school IDs (%s)', (schoolId) => {
    expect(decodeBackendToken(makeToken({ school_id: schoolId }))?.schoolId).toBeUndefined();
  });

  it('marks a past exp as expired', () => {
    const token = makeToken({ exp: Math.floor((Date.now() - HOUR_MS) / 1000), roles: ['guru'] });

    expect(decodeBackendToken(token)?.expired).toBeTruthy();
  });

  it('returns null for a missing or unreadable cookie', () => {
    expect(decodeBackendToken()).toBeNull();
    expect(decodeBackendToken('not-a-jwt')).toBeNull();
  });

  it('rejects primitive JWT claims', () => {
    for (const claims of [null, true, 12, 'guru']) {
      expect(
        decodeBackendToken(`${encodeSegment({ alg: 'HS256' })}.${encodeSegment(claims)}.signature`),
      ).toBeNull();
    }
  });

  it('drops non-string role entries', () => {
    const token = makeToken({ roles: ['guru', 7, null] });

    expect(decodeBackendToken(token)?.roles).toStrictEqual(['guru']);
  });
});

describe(isAllowedPage, () => {
  it('admits teachers and administrators to personal attendance', () => {
    expect(isAllowedPage(['guru'], 'absen')).toBeTruthy();
    expect(isAllowedPage(['admin'], 'absen')).toBeTruthy();
  });

  it('admits kesiswaan to personal attendance', () => {
    expect(isAllowedPage(['kesiswaan'], 'absen')).toBeTruthy();
  });

  it('denies other roles access to teacher attendance', () => {
    for (const roles of [[], ['tu'], ['kepala_sekolah']]) {
      expect(isAllowedPage(roles, 'absen')).toBeFalsy();
    }
  });

  it('allows kesiswaan only on kedisiplinan and guru on presensi', () => {
    expect(isAllowedPage(['guru'], 'presensi')).toBeTruthy();
    expect(isAllowedPage(['kesiswaan'], 'kedisiplinan')).toBeTruthy();
  });

  it.each(['admin', 'tu'])(
    'reserves daily attendance for teachers and keeps recaps open for %s',
    (role) => {
      expect(isAllowedPage([role], 'presensi')).toBeFalsy();
      expect(isAllowedPage([role], 'rekap')).toBeTruthy();
    },
  );

  it.each(['guru', 'admin', 'school_admin', 'tu'])(
    'denies %s access to kedisiplinan',
    (role) => {
      expect(isAllowedPage([role], 'kedisiplinan')).toBeFalsy();
    },
  );

  it.each(['kepala_sekolah', 'kepsek'])('allows %s read-only access to kedisiplinan', (role) => {
    expect(isAllowedPage([role], 'kedisiplinan')).toBeTruthy();
    expect(canManageDiscipline([role])).toBeFalsy();
  });

  it('permits only kesiswaan to manage discipline records', () => {
    expect(canManageDiscipline(['kesiswaan'])).toBeTruthy();
    expect(canManageDiscipline(['kepala_sekolah'])).toBeFalsy();
    expect(canManageDiscipline(['guru'])).toBeFalsy();
  });

  it('matches the backend administrator role exactly', () => {
    expect(isAllowedPage(['admin'], 'master-data')).toBeTruthy();
    expect(isAllowedPage(['school_admin'], 'master-data')).toBeFalsy();
  });

  it('reserves student letters for accounts with the teacher role', () => {
    expect(isAllowedPage(['guru'], 'surat')).toBeTruthy();
    expect(isAllowedPage(['guru', 'tu'], 'surat')).toBeTruthy();
    expect(isAllowedPage(['tu'], 'surat')).toBeFalsy();
  });

  it('allows QR management only for accounts with the TU role', () => {
    expect(isAllowedPage(['tu'], 'qr')).toBeTruthy();
    expect(isAllowedPage(['admin'], 'qr')).toBeFalsy();
    expect(isAllowedPage(['admin', 'tu'], 'qr')).toBeTruthy();
  });

  it.each(['kepala_sekolah', 'kepsek'])(
    'allows %s to read recaps and denies daily edits',
    (role) => {
      expect(isAllowedPage([role], 'rekap')).toBeTruthy();
      expect(isAllowedPage([role], 'presensi')).toBeFalsy();
    },
  );

  it('allows every signed-in role on unrestricted dashboard pages', () => {
    expect(isAllowedPage(['tu'], '')).toBeTruthy();
    expect(isAllowedPage(['kepsek'], 'segera')).toBeTruthy();
  });
});

describe(dashboardHrefForRoles, () => {
  it('starts administrators in Master Data', () => {
    expect(dashboardHrefForRoles(['admin'])).toBe('/dashboard/master-data');
  });
});

describe(canManageRecaps, () => {
  it('permits edits for TU and administrator roles', () => {
    expect(canManageRecaps(['admin'])).toBeTruthy();
    expect(canManageRecaps(['tu'])).toBeTruthy();
    expect(canManageRecaps(['kepala_sekolah', 'tu'])).toBeTruthy();
  });

  it.each(['kepala_sekolah', 'kepsek', 'guru', 'kesiswaan'])('denies %s recap edits', (role) => {
    expect(canManageRecaps([role])).toBeFalsy();
  });
});
