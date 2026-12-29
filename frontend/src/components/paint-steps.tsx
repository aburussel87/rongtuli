import type { ComponentType } from 'react';
import './paint-steps.css';

export interface PaintStep {
  Icon: ComponentType<{ size?: number }>;
  title: string;
  text: string;
}

/** Steps that appear one after another, joined by a line of paint. */
export const PaintSteps = ({ steps }: { steps: PaintStep[] }) => (
  <ol className="paint-steps">
    {steps.map(({ Icon, title, text }, i) => (
      <li key={title} style={{ animationDelay: `${150 + i * 220}ms` }}>
        <span className="paint-icon" style={{ ['--from' as string]: `var(--paint-${(i % 5) + 1})`, ['--to' as string]: `var(--paint-${((i + 1) % 5) + 1})`, animationDelay: `${250 + i * 220}ms` }}>
          <Icon size={22} />
        </span>
        <span className="min-w-0">
          <b className="block text-sm">{title}</b>
          <span className="mt-0.5 block text-sm text-ink-2">{text}</span>
        </span>
      </li>
    ))}
  </ol>
);
