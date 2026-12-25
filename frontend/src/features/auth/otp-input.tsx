'use client';
import { useEffect, useRef } from 'react';

/**
 * One box per digit. Typing moves forward, Backspace moves back, arrows move freely, and pasting
 * or phone autofill ("From Messages"/"From Mail") fills every box at once. Calls `onComplete`
 * when the last box is filled.
 */
export function OtpInput({
  length,
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus,
}: {
  length: number;
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  useEffect(() => {
    if (autoFocus) refs.current[Math.min(value.length, length - 1)]?.focus();
    // Only on mount / when the number of boxes changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocus, length]);

  // Wrong code: clear and go back to the first box.
  useEffect(() => {
    if (invalid) refs.current[0]?.focus();
  }, [invalid]);

  const focus = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const set = (next: string) => {
    const clean = next.replace(/\D/g, '').slice(0, length);
    onChange(clean);
    if (clean.length === length) onComplete?.(clean);
    return clean;
  };

  return (
    <div className={`flex justify-center gap-2 sm:gap-3 ${invalid ? 'animate-[shake_0.4s_ease-in-out]' : ''}`} role="group" aria-label={`${length}-digit sign-in code`}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          // Only the first box offers autofill, so the whole code lands in one go.
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          maxLength={i === 0 ? length : 1}
          className={[
            'h-14 w-11 rounded-2xl border-2 bg-surface text-center text-2xl font-extrabold text-ink caret-primary outline-none transition sm:h-16 sm:w-13',
            'shadow-[0_6px_16px_-10px_rgb(61_54_216/0.45)] focus:-translate-y-0.5 focus:border-primary focus:shadow-[0_10px_24px_-10px_rgb(61_54_216/0.6)]',
            invalid ? 'border-bad/70 bg-bad-soft/50' : d ? 'border-primary/40' : 'border-line',
            disabled ? 'opacity-60' : '',
          ].join(' ')}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            const typed = e.target.value.replace(/\D/g, '');
            if (!typed) return;
            if (typed.length > 1) {
              // Autofill or a fast paste into one box: spread from this position.
              const filled = set((value.slice(0, i) + typed).slice(0, length));
              focus(filled.length);
              return;
            }
            // Digits stay contiguous: typing into a box past the end just appends.
            const at = Math.min(i, value.length);
            set(value.slice(0, at) + typed + value.slice(at + 1));
            focus(at + 1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace') {
              e.preventDefault();
              if (digits[i]) {
                // Remove this digit; the ones after it shift left so there are no gaps.
                onChange(value.slice(0, i) + value.slice(i + 1));
              } else if (i > 0) {
                onChange(value.slice(0, i - 1) + value.slice(i));
                focus(i - 1);
              }
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              focus(i - 1);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              focus(i + 1);
            }
          }}
          onPaste={(e) => {
            e.preventDefault();
            const filled = set(e.clipboardData.getData('text'));
            focus(filled.length);
          }}
        />
      ))}
    </div>
  );
}
