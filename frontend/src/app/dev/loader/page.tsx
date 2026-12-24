import { notFound } from 'next/navigation';
import { LoaderDemo } from './loader-demo';

export const metadata = { title: 'Loaders', robots: { index: false } };

/** Every loading state on one page. Only while developing: the live site answers "not found". */
export default function LoaderPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <LoaderDemo />;
}
