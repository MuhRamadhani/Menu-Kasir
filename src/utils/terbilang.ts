/**
 * Converts numbers to Indonesian words (terbilang).
 * Example:
 * 8000 -> "delapan ribu"
 * 14000 -> "empat belas ribu"
 * 506000 -> "lima ratus enam ribu"
 */
export function numberToIndonesianWords(n: number): string {
  if (isNaN(n) || n === 0) return 'nol';
  n = Math.floor(Math.abs(n));

  const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];

  function convert(x: number): string {
    if (x < 12) return satuan[x];
    if (x < 20) return convert(x - 10) + ' belas';
    if (x < 100) return convert(Math.floor(x / 10)) + ' puluh' + (x % 10 !== 0 ? ' ' + convert(x % 10) : '');
    if (x < 200) return 'seratus' + (x - 100 !== 0 ? ' ' + convert(x - 100) : '');
    if (x < 1000) return convert(Math.floor(x / 100)) + ' ratus' + (x % 100 !== 0 ? ' ' + convert(x % 100) : '');
    if (x < 2000) return 'seribu' + (x - 1000 !== 0 ? ' ' + convert(x - 1000) : '');
    if (x < 1000000) return convert(Math.floor(x / 1000)) + ' ribu' + (x % 1000 !== 0 ? ' ' + convert(x % 1000) : '');
    if (x < 1000000000) return convert(Math.floor(x / 1000000)) + ' juta' + (x % 1000000 !== 0 ? ' ' + convert(x % 1000000) : '');
    if (x < 1000000000000) return convert(Math.floor(x / 1000000000)) + ' miliar' + (x % 1000000000 !== 0 ? ' ' + convert(x % 1000000000) : '');
    return String(x);
  }

  return convert(n).trim();
}
