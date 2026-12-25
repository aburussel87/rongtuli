import { notFound } from 'next/navigation';
import { LogoDemo } from './logo-demo';

export const metadata = { title: 'Logo', robots: { index: false } };

/** The moving logo in every size and place. Only while developing: the live site answers "not found". */
export default function LogoPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <LogoDemo />;
}
