import Link from 'next/link';
import { Fragment } from 'react';

const MARKS = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;

/** Words with links and bold in them: "Read the [Terms](/legal/terms)", "**Free** for you". The app writes them the same way. */
export function Prose({ text }: { text: string }) {
  let at = 0;
  const parts = [...text.matchAll(MARKS)].map((m) => {
    const before = text.slice(at, m.index);
    at = m.index + m[0].length;
    return (
      <Fragment key={m.index}>
        {before}
        {m[3] ? (
          <b>{m[3]}</b>
        ) : m[2].startsWith('/') ? (
          <Link href={m[2]} className="link">
            {m[1]}
          </Link>
        ) : (
          <a href={m[2]} className="link">
            {m[1]}
          </a>
        )}
      </Fragment>
    );
  });
  return (
    <>
      {parts}
      {text.slice(at)}
    </>
  );
}

/** The same words without the marks, for search engines. */
export const plain = (text: string) => text.replace(MARKS, (_, link, _to, bold) => link ?? bold);
