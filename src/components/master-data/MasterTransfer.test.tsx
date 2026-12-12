import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ExcelJS from 'exceljs';
import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { page } from 'vitest/browser';
import type { MasterData } from '@/services/masterDataApi';
import { MasterTransfer } from './MasterTransfer';
import { makeWorkbook } from './masterWorkbook';

afterEach(() => vi.unstubAllGlobals());

it('imports an Excel subject and skips it when uploaded again after refreshing the inventory', async () => {
  const data: MasterData = {
    school: { id: 1, nama: 'SD', jenjang: 'SD' },
    academic_years: [],
    staff: [],
    students: [],
    classes: [],
    subjects: [],
    holidays: [],
    assignments: [],
  };
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await makeWorkbook('subjects', data, true));
  book.worksheets[0]!.addRow(['', 'IPA', 'Ilmu Alam']);
  const file = new File([await book.xlsx.writeBuffer()], 'mapel.xlsx');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/backend/v1/master-data') return Response.json({ data });
      if (url.endsWith('/subjects') && init?.method === 'POST') {
        const subject = { id: 5, ...JSON.parse(String(init.body)) };
        data.subjects.push(subject);
        return Response.json({ data: subject });
      }
      return new Response(null, { status: 404 });
    }),
  );
  await render(
    <QueryClientProvider client={new QueryClient()}>
      <MasterTransfer schoolId={1} />
    </QueryClientProvider>,
  );
  await page.getByRole('combobox').selectOptions('subjects');
  for (const message of [
    '1 baris tersimpan, 0 baris sudah ada',
    '0 baris tersimpan, 1 baris sudah ada',
  ]) {
    await page.getByLabelText('File Excel untuk diimpor').upload(file);
    await page.getByRole('button', { name: 'Impor data' }).click();
    await expect.element(page.getByRole('status')).toHaveTextContent(message);
  }
  expect(data.subjects).toHaveLength(1);
});
