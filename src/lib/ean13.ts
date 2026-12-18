// EAN-13 bar pattern ("1" = black module). UPC-A (12 digits) is EAN-13 with a leading 0.
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function ean13Modules(code: string): string | null {
  const c = code.length === 12 ? `0${code}` : code;
  if (!/^\d{13}$/.test(c)) return null;
  const invert = (s: string) => [...s].map(b => (b === '1' ? '0' : '1')).join('');
  const left = [...c.slice(1, 7)].map((d, i) => (PARITY[+c[0]][i] === 'L' ? L[+d] : [...invert(L[+d])].reverse().join(''))).join('');
  const right = [...c.slice(7)].map(d => invert(L[+d])).join('');
  return `101${left}01010${right}101`;
}
