import type { ReactNode } from 'react';
import { BrandMark, LivingO, Wordmark } from '@/components/logo';

const word = 'font-display font-extrabold tracking-tight';
const Admin = () => <span className="text-xs font-semibold tracking-normal opacity-70">admin</span>;

const Card = ({ title, dark, children }: { title: string; dark?: boolean; children: ReactNode }) => (
  <section className={`card flex flex-wrap items-center gap-x-10 gap-y-6 p-5 ${dark ? 'bg-night text-white' : ''}`}>
    <h2 className="w-full font-bold">{title}</h2>
    {children}
  </section>
);

const Line = ({ size, text, admin }: { size: number; text: string; admin?: boolean }) => (
  <span className={`flex items-center gap-2 ${word} ${text}`}>
    <BrandMark size={size} />
    <span>
      <Wordmark /> {admin && <Admin />}
    </span>
  </span>
);

export function LogoDemo() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <h1 className="h1">Logo</h1>
      <Card title="Large">
        <Line size={96} text="text-7xl sm:text-8xl" />
      </Card>
      <Card title="As it is used: website, admin, sign-in">
        <Line size={30} text="text-[1.375rem]" />
        <Line size={30} text="text-[1.375rem]" admin />
        <Line size={34} text="text-xl" />
      </Card>
      <Card title="On dark" dark>
        <Line size={30} text="text-[1.375rem]" />
        <Line size={30} text="text-[1.375rem]" admin />
        <Line size={56} text="text-5xl" />
      </Card>
      <Card title="Narrow phones: only the picture">
        <BrandMark size={30} />
        <BrandMark size={128} />
      </Card>
      <Card title="Only the o">
        <span className={`${word} text-[12rem] leading-none`}>
          <LivingO />
        </span>
      </Card>
    </main>
  );
}
