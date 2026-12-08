import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

// Run against a local test stack with a seeded school and a kesiswaan account.
const username = process.env.IFTER_E2E_USERNAME;
const password = process.env.IFTER_E2E_PASSWORD;

test('deletes a discipline type through the browser proxy and confirms its absence on reload', async ({
  request,
}) => {
  test.skip(!username || !password, 'Requires an integration database and test account.');
  const session = await request.post('/api/auth/session', { data: { username, password } });
  expect(session.status()).toBe(200);

  const types = '/api/backend/v1/discipline/types';
  const kode = `TEST-${randomUUID().slice(0, 12)}`.toUpperCase();
  const create = await request.post(types, {
    data: { kode, nama: 'Integration test', kategori: 'lainnya', poin_default: 0 },
  });
  expect(create.status()).toBe(201);
  const { data: created } = await create.json();
  expect(created.kode).toBe(kode);
  expect(created.id).toBeGreaterThan(0);
  const resource = `${types}/${created.id}`;
  let cleanupRequired = true;

  try {
    const before = await request.get(types);
    expect(before.status()).toBe(200);
    const beforeEnvelope = await before.json();
    expect(beforeEnvelope.data).toContainEqual(expect.objectContaining({ kode }));

    const deletion = await request.delete(resource);
    expect(deletion.status()).toBe(200);
    const deletionEnvelope = await deletion.json();
    expect(deletionEnvelope.data).toEqual({ deleted: true });
    cleanupRequired = false;

    const after = await request.get(types);
    expect(after.status()).toBe(200);
    const afterEnvelope = await after.json();
    expect(afterEnvelope.data).not.toContainEqual(expect.objectContaining({ kode }));
    const repeated = await request.delete(resource);
    expect(repeated.status()).toBe(404);
    const repeatedEnvelope = await repeated.json();
    expect(repeatedEnvelope.error.code).toBe('not_found');
  } finally {
    // Only clean up the unique type created by this test on partial failure.
    if (cleanupRequired) {
      await request.delete(resource);
    }
  }
});
