import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import type { Receipt } from './receipt';

const FONTS = join(__dirname, '../../assets/fonts');
const [INK, SOFT, FAINT, LINE, MAIN] = ['#14121f', '#4b475c', '#7c788c', '#dcd9e6', '#4a34f5'];
const [WIDTH, HEIGHT, EDGE] = [420, 595, 36];
const INNER = WIDTH - EDGE * 2;

type Font = 'regular' | 'bold';
/** The main font has no Bangla letters and no taka sign, so those parts are set in one that does. */
const parts = (text: string) => text.split(/([\u0980-\u09ff\u200c\u200d]+)/).filter(Boolean);
const isBangla = (text: string) => /^[\u0980-\u09ff\u200c\u200d]/.test(text);

/** One receipt on A5 paper. */
export function receiptPdf(r: Receipt): Promise<Buffer> {
  const doc = new PDFDocument({ size: [WIDTH, HEIGHT], margin: EDGE, info: { Title: `${r.title}, ${r.number}`, Author: 'Tulio' } });
  const done = new Promise<Buffer>((resolve, reject) => {
    const bytes: Buffer[] = [];
    doc.on('data', (b: Buffer) => bytes.push(b)).on('end', () => resolve(Buffer.concat(bytes))).on('error', reject);
  });
  doc.registerFont('regular', join(FONTS, 'PlusJakartaSans-Regular.ttf')).registerFont('bold', join(FONTS, 'PlusJakartaSans-Bold.ttf')).registerFont('bangla', join(FONTS, 'TiroBangla.ttf'));

  const pick = (text: string, font: Font) => doc.font(isBangla(text) ? 'bangla' : font);
  const wide = (text: string, font: Font, size: number) => parts(text).reduce((sum, p) => sum + pick(p, font).fontSize(size).widthOfString(p), 0);
  /** Wraps within `width` and returns where the text ends. */
  const write = (text: string, x: number, y: number, { font = 'regular' as Font, size = 10, colour = INK, width = INNER } = {}) => {
    doc.fillColor(colour);
    const all = parts(text);
    all.forEach((p, i) => {
      pick(p, font).fontSize(size);
      // On one line of writing, whatever the font.
      const more = { width, continued: i < all.length - 1, baseline: 'alphabetic' as const };
      if (i) doc.text(p, more);
      else doc.text(p, x, y + size, more);
    });
    return doc.y - size;
  };
  const right = (text: string, y: number, font: Font = 'regular', size = 10, colour = INK) => {
    doc.fillColor(colour);
    let x = WIDTH - EDGE - wide(text, font, size);
    for (const p of parts(text)) {
      pick(p, font).fontSize(size).text(p, x, y + size, { lineBreak: false, baseline: 'alphabetic' });
      x += doc.widthOfString(p);
    }
  };
  const rule = (y: number) => doc.moveTo(EDGE, y).lineTo(WIDTH - EDGE, y).lineWidth(0.7).dash(3, { space: 3 }).strokeColor(LINE).stroke().undash();
  /** Starts a new page when `space` doesn't fit any more. */
  const room = (y: number, space: number) => {
    if (y + space <= HEIGHT - EDGE) return y;
    doc.addPage();
    return EDGE;
  };

  doc.rect(0, 0, WIDTH, 6).fill(MAIN);
  write('tulio', EDGE, 30, { font: 'bold', size: 22, colour: MAIN });
  right(r.title, 32, 'bold', 13);
  right(r.number, 50, 'regular', 10, SOFT);
  write(r.at, EDGE, 60, { size: 9, colour: FAINT, width: 200 });
  let y = 84;
  if (r.test) {
    doc.roundedRect(EDGE, y, INNER, 22, 6).fill('#fff3d6');
    write('Test mode: no real money was moved.', EDGE + 10, y + 5, { size: 9, colour: '#7a5200' });
    y += 34;
  }
  const column = INNER / r.people.length;
  const ends = r.people.map((p, i) => {
    const [x, width] = [EDGE + i * column, column - 10];
    let at = write(p.role, x, y, { size: 8.5, colour: FAINT, width });
    at = write(p.name, x, at + 1, { font: 'bold', width });
    return p.username ? write(`@${p.username}`, x, at, { size: 9, colour: SOFT, width }) : at;
  });
  y = Math.max(...ends) + 12;
  rule(y);
  y += 12;
  for (const l of r.lines) {
    y = room(y, 44);
    if (l.amount) right(l.amount, y);
    const width = INNER - 110;
    let at = write(l.text, EDGE, y, { font: 'bold', width });
    if (l.note) at = write(l.note, EDGE, at, { size: 9, colour: SOFT, width });
    y = at + 8;
  }
  if (r.totals.length) {
    y = room(y, 30);
    rule(y + 2);
    y += 14;
    for (const t of r.totals) {
      y = room(y, 22);
      const [font, size] = [t.strong ? 'bold' : 'regular', t.strong ? 13 : 10] as const;
      right(t.amount, y, font, size);
      write(t.label, EDGE, y, { font, size, colour: t.strong ? INK : SOFT, width: 200 });
      y += t.strong ? 24 : 17;
    }
  }
  y = room(y, 40);
  rule(y + 2);
  y = write(r.status, EDGE, y + 14, { font: 'bold' }) + 10;
  for (const f of r.facts) {
    y = room(y, 30);
    y = write(f.label, EDGE, y, { size: 8.5, colour: FAINT });
    y = write(f.value, EDGE, y, { size: 9, colour: SOFT }) + 6;
  }
  y = room(y, 34);
  write(`Made ${r.madeAt}. Tulio doesn’t store receipts: each one is made new from the payment. tulio.bd`, EDGE, Math.max(y + 6, HEIGHT - EDGE - 36), { size: 8, colour: FAINT });
  doc.end();
  return done;
}
