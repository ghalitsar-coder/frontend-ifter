import { afterEach, describe, expect, it, vi } from 'vitest';
import { activateAcademicYear, loadMasterData, setStudentEnrollment } from './masterDataApi';

describe('Master data API', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects an incomplete inventory response instead of inventing a school', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof globalThis.fetch>()
        .mockResolvedValue(Response.json({ data: { academic_years: [] } })),
    );

    await expect(loadMasterData()).rejects.toMatchObject({ code: 'invalid_response' });
  });

  it('sends the previously reviewed enrollment as part of a move', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ data: { id: 12 } }));
    vi.stubGlobal('fetch', fetch);

    await setStudentEnrollment(12, { class_id: 5, expected_class_id: 3, tgl_masuk: '2026-08-02' });
    expect(fetch).toHaveBeenCalledWith(
      '/api/backend/v1/master-data/students/12/enrollment',
      expect.objectContaining({
        method: 'PUT',
        body: '{"class_id":5,"expected_class_id":3,"tgl_masuk":"2026-08-02"}',
      }),
    );
  });

  it('rejects an activation when the backend does not confirm the update', async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(Response.json({ data: { id: 0 } }));
    vi.stubGlobal('fetch', fetch);

    await expect(activateAcademicYear(8)).rejects.toMatchObject({ code: 'invalid_response' });
    expect(fetch).toHaveBeenCalledWith(
      '/api/backend/v1/master-data/academic-years/8/active',
      expect.objectContaining({ method: 'PUT', body: '{}' }),
    );
  });
});
