'use client';

/** Off unless ticked, so a borrowed or shared computer isn't remembered for long. */
export function TrustDevice({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-surface-2/70 px-4 py-3 text-sm">
      <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0 accent-primary" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        <span className="block font-semibold">Trust this device</span>
        <span className="block text-xs text-muted">Stay logged in for longer. Only for a device that&apos;s yours.</span>
      </span>
    </label>
  );
}
