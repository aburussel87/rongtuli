import './steps.css';

/** One stroke of paint under the question. */
export const Underline = () => (
  <svg viewBox="0 0 220 16" aria-hidden className="step-underline mx-auto mt-1 w-40 overflow-visible sm:w-56" fill="none" strokeLinecap="round">
    <defs>
      <linearGradient id="question-paint" gradientUnits="userSpaceOnUse" x1="0" x2="220" y1="0" y2="0">
        <stop stopColor="var(--paint-1)" />
        <stop offset="0.5" stopColor="var(--paint-3)" />
        <stop offset="1" stopColor="var(--paint-5)" />
      </linearGradient>
    </defs>
    <path d="M6 10 C60 1 140 14 214 5" stroke="url(#question-paint)" strokeWidth={7} pathLength={1} />
  </svg>
);
