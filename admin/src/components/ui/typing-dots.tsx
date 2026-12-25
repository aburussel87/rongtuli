/* Copied from frontend/src/components/ui/typing-dots.tsx by scripts/sync-shared.ts. Edit it there. */
/** Three bouncing dots, with "Rafi is typing" for screen readers. */
export function TypingDots({ names }: { names: string[] }) {
  return (
    <>
      <span className="sr-only">{typingText(names)}</span>
      <span className="flex gap-1" aria-hidden>
        {[0, 150, 300].map((d) => (
          <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
    </>
  );
}

/** "Rafi is typing", "Rafi and Mina are typing", or "Several people are typing". */
export function typingText(displayNames: string[]): string {
  const names = displayNames.map((n) => n.split(' ')[0]);
  if (names.length > 3) return 'Several people are typing';
  return names.length === 1 ? `${names[0]} is typing` : `${names.slice(0, -1).join(', ')} and ${names.at(-1)} are typing`;
}
