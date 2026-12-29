import { join } from 'node:path';
import PDFDocument from 'pdfkit';
import type { Receipt } from './receipt';

const FONTS = join(__dirname, '../../assets/fonts');
const BLACK = '#000000';
const [WIDTH, HEIGHT, EDGE, FOOT] = [595.28, 841.89, 51, 84];
const [INNER, RIGHT] = [WIDTH - EDGE * 2, WIDTH - EDGE];
/** Right edges of the number columns. */
const [QUANTITY, UNIT] = [RIGHT - 160, RIGHT - 80];

type Font = 'regular' | 'bold';
interface Style {
  font?: Font;
  size?: number;
  width?: number;
  /** Between the letters. */
  space?: number;
}
/** The main font has no Bangla letters and no taka sign, so those parts are set in one that does. */
const parts = (text: string) => text.split(/([\u0980-\u09ff\u200c\u200d]+)/).filter(Boolean);
const isBangla = (text: string) => /^[\u0980-\u09ff\u200c\u200d]/.test(text);

/**
 * A plain invoice on A4, in black only so that any printer does it justice. The website prints the same page
 * itself: frontend/src/features/receipts/invoice.tsx.
 */
export function receiptPdf(r: Receipt): Promise<Buffer> {
  const paper = r.printed;
  const doc = new PDFDocument({ size: 'A4', margin: 0, bufferPages: true, info: { Title: `${paper.title}, ${r.number}`, Author: 'Tulio' } });
  const done = new Promise<Buffer>((resolve, reject) => {
    const bytes: Buffer[] = [];
    doc.on('data', (b: Buffer) => bytes.push(b)).on('end', () => resolve(Buffer.concat(bytes))).on('error', reject);
  });
  doc.registerFont('regular', join(FONTS, 'PTSerif-Regular.ttf')).registerFont('bold', join(FONTS, 'PTSerif-Bold.ttf')).registerFont('bangla', join(FONTS, 'TiroBangla.ttf'));

  const pick = (text: string, font: Font) => doc.font(isBangla(text) ? 'bangla' : font);
  /** Wraps within `width` and returns where the text ends. */
  const write = (text: string, x: number, y: number, { font = 'regular', size = 10, width = INNER, space = 0 }: Style = {}) => {
    doc.fillColor(BLACK);
    const all = parts(text);
    all.forEach((p, i) => {
      pick(p, font).fontSize(size);
      // On one line of writing, whatever the font.
      const more = { width, characterSpacing: space, lineGap: 1.5, continued: i < all.length - 1, baseline: 'alphabetic' as const };
      if (i) doc.text(p, more);
      else doc.text(p, x, y + size, more);
    });
    return doc.y - size;
  };
  /** One line that ends at `end`, or with its middle there. */
  const until = (text: string, end: number, y: number, { font = 'regular', size = 10, space = 0 }: Style = {}, share = 1) => {
    doc.fillColor(BLACK);
    const wide = parts(text).map((p) => pick(p, font).fontSize(size).widthOfString(p, { characterSpacing: space }));
    let x = end - wide.reduce((a, b) => a + b, 0) * share;
    parts(text).forEach((p, i) => {
      pick(p, font).fontSize(size).text(p, x, y + size, { lineBreak: false, characterSpacing: space, baseline: 'alphabetic' });
      x += wide[i];
    });
  };
  const label = (text: string, x: number, y: number, width = INNER) => write(text.toUpperCase(), x, y, { size: 7.5, space: 0.75, width });
  const rule = (y: number, thick = 0.75, from = EDGE) => doc.moveTo(from, y).lineTo(RIGHT, y).lineWidth(thick).strokeColor(BLACK).stroke();
  const double = (y: number, from = EDGE) => {
    rule(y, 0.75, from);
    rule(y + 2.25, 0.75, from);
  };
  /** Starts a new page when `space` doesn't fit any more. */
  const room = (y: number, space: number, start: () => number = () => EDGE) => {
    if (y + space <= HEIGHT - FOOT) return y;
    doc.addPage();
    return start();
  };

  // Letterhead
  write('TULIO', EDGE, EDGE - 4, { font: 'bold', size: 23, space: 3.6 });
  write('A marketplace for independent artists', EDGE, EDGE + 27, { size: 8.5 });
  until(paper.title.toUpperCase(), RIGHT, EDGE + 3, { size: 15, space: 1.8 });
  until(r.number, RIGHT, EDGE + 26, { size: 10 });
  double(EDGE + 50);
  let y = EDGE + 66;
  if (r.test) {
    doc.rect(EDGE, y, INNER, 20).lineWidth(0.75).strokeColor(BLACK).stroke();
    until('Test mode: no real money was moved.', WIDTH / 2, y + 4.5, { size: 9 }, 0.5);
    y += 34;
  }

  // Who and when
  const about = [...paper.people, { role: 'Date', lines: [r.at.replace(/, Bangladesh time$/, ''), 'Bangladesh time'] }];
  const [columns, gap] = [Math.min(about.length, 4), 16];
  const column = (INNER - gap * (columns - 1)) / columns;
  const ends = about.map((p, i) => {
    const x = EDGE + i * (column + gap);
    let at = label(p.role, x, y, column) + 3;
    p.lines.forEach((l, n) => (at = write(l, x, at, { font: n ? 'regular' : 'bold', size: n ? 9 : 10, width: column })));
    return at;
  });
  y = Math.max(...ends) + 22;

  // What
  const priced = paper.lines.some((l) => l.amount);
  const head = (at: number) => {
    rule(at);
    label('Description', EDGE, at + 6);
    if (priced) {
      const style = { size: 7.5, space: 0.75 };
      until('QTY', QUANTITY, at + 6, style);
      until('UNIT PRICE', UNIT, at + 6, style);
      until('AMOUNT', RIGHT, at + 6, style);
    }
    rule(at + 21);
    return at + 29;
  };
  y = head(room(y, 70));
  const width = priced ? INNER - 220 : INNER;
  paper.lines.forEach((l, i) => {
    doc.font('bold').fontSize(10);
    const tall = doc.heightOfString(l.text, { width, lineGap: 1.5 }) + 30;
    const was = y;
    y = room(y, tall, () => head(EDGE));
    if (i && y === was) rule(y - 7, 0.25);
    if (l.amount) {
      until(String(l.quantity), QUANTITY, y);
      if (l.unit) until(l.unit, UNIT, y);
      until(l.amount, RIGHT, y);
    }
    let at = write(l.text, EDGE, y, { font: 'bold', width });
    if (l.note) at = write(l.note, EDGE, at, { size: 9, width });
    y = at + 14;
  });
  rule(y - 6);

  // How much
  const from = RIGHT - 204;
  if (r.totals.length) y = room(y + 6, r.totals.length * 18 + 20);
  for (const t of r.totals) {
    if (t.strong) {
      rule(y + 3, 0.75, from);
      write(t.label, from, y + 9, { font: 'bold', size: 12, width: 110 });
      until(t.amount, RIGHT, y + 9, { font: 'bold', size: 12 });
      double(y + 29, from);
      y += 39;
    } else {
      write(t.label, from, y, { width: 110 });
      until(t.amount, RIGHT, y);
      y += 18;
    }
  }

  // Where the money is, and how to check it
  y = room(y + 24, 60);
  y = write(r.status, EDGE, y, { font: 'bold' }) + 8;
  for (const f of r.facts) {
    y = room(y, 30);
    y = label(f.label, EDGE, y) + 1;
    y = write(f.value, EDGE, y, { size: 9 }) + 6;
  }

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    rule(HEIGHT - 66, 0.4);
    const foot = (text: string, line: number) => until(text, WIDTH / 2, HEIGHT - 58 + line * 12, { size: 8 }, 0.5);
    foot('Tulio · tulio.bd · support@tulio.bd', 0);
    foot(`Issued electronically on ${r.madeAt.replace(/, Bangladesh time$/, '')}. Valid without a signature.${count > 1 ? ` Page ${i + 1} of ${count}.` : ''}`, 1);
  }
  doc.end();
  return done;
}
