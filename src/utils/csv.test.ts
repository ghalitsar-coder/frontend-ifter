import { describe, expect, it } from 'vitest';
import { buildCsv } from './csv';

describe(buildCsv, () => {
  it('escapes separators and quotes and neutralizes spreadsheet formulas in strings', () => {
    expect(
      buildCsv([
        ['Nama', 'Catatan', 'Angka'],
        ['Ayu, "A"', 'baris satu\r\nbaris dua', -15],
        ['=1+1', '  @RUMUS()', '+6281200000000'],
        ['\tweird', '-123', '＝1+1'],
      ]),
    ).toBe(
      [
        'Nama,Catatan,Angka',
        '"Ayu, ""A""","baris satu\r\nbaris dua",-15',
        "'=1+1,'  @RUMUS(),'+6281200000000",
        "'\tweird,'-123,'＝1+1",
      ].join('\r\n'),
    );
  });
});
