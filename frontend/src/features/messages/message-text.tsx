import { Fragment } from 'react';

/** The full stop or bracket after a link isn't part of it. */
const TRAILING = /[.,;:!?)\]}'"।]+$/;

/** Text with its links clickable; they open in a new tab. */
function Linkified({ text }: { text: string }) {
  return text.split(/(https?:\/\/[^\s<]+)/g).map((part, i) => {
    if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
    const url = part.replace(TRAILING, '');
    return (
      <Fragment key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
          {url}
        </a>
        {part.slice(url.length)}
      </Fragment>
    );
  });
}

type Block = { text: string } | { rows: string[][] };

/** A copied table arrives as lines with tabs between the cells. Two or more in a row become a table. */
function splitTables(body: string): Block[] {
  const out: Block[] = [];
  const lines = body.split('\n');
  for (let i = 0; i < lines.length; ) {
    let j = i;
    while (j < lines.length && lines[j].includes('\t')) j++;
    if (j - i >= 2) {
      out.push({ rows: lines.slice(i, j).map((l) => l.split('\t').map((c) => c.trim())) });
      i = j;
      continue;
    }
    const last = out.at(-1);
    if (last && 'text' in last) last.text += `\n${lines[i]}`;
    else out.push({ text: lines[i] });
    i++;
  }
  return out;
}

/** A pasted table as a list: the first cell stands out, the rest follow it. */
function TableList({ rows, mine }: { rows: string[][]; mine: boolean }) {
  // With three or more rows, the first is the heading row ("Size | Price").
  const head = rows.length >= 3 ? rows[0] : null;
  const body = (head ? rows.slice(1) : rows).filter((r) => r.some(Boolean));
  const muted = mine ? 'text-white/70' : 'text-muted';
  return (
    <span className="my-1 block">
      {head && <span className={`block text-xs font-medium ${muted}`}>{head.filter(Boolean).join(' → ')}</span>}
      <ul className={`mt-0.5 list-disc space-y-1 pl-4 ${mine ? 'marker:text-white/60' : 'marker:text-muted'}`}>
        {body.map(([first, ...rest], i) => {
          const others = rest.map((c, k) => ({ c, label: head?.[k + 1] })).filter((x) => x.c);
          return (
            <li key={i}>
              <span className="font-semibold">
                <Linkified text={first} />
              </span>
              {others.length === 1 && (
                <>
                  {' '}
                  <span className={muted}>→</span> <Linkified text={others[0].c} />
                </>
              )}
              {others.length > 1 && (
                <span className={`block text-[13px] ${muted}`}>
                  {others.map(({ c, label }, k) => (
                    <Fragment key={k}>
                      {k > 0 && ' · '}
                      {label && `${label}: `}
                      <Linkified text={c} />
                    </Fragment>
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </span>
  );
}

/** What a message says: links clickable, and pasted tables as lists. */
export function MessageText({ body, mine }: { body: string; mine: boolean }) {
  return splitTables(body).map((b, i) => ('rows' in b ? <TableList key={i} rows={b.rows} mine={mine} /> : <Linkified key={i} text={b.text} />));
}
