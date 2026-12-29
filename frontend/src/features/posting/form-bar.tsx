import { Box, KeyIcon } from '@/components/icons';
import { LearnLink } from '@/features/learn/learn-link';
import { FORMS, type Form } from './words';

export const FormIcon = ({ form, size = 20 }: { form: Form; size?: number }) => (form === 'DIGITAL' ? <KeyIcon size={size} /> : <Box size={size} />);

/** The chosen kind, and what it means for who orders it, or for who makes it. */
export const FormBar = ({ form, onChange, toMake = false }: { form: Form; onChange?: () => void; toMake?: boolean }) => (
  <div className="flex items-center gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
    <span className="shrink-0 text-primary">
      <FormIcon form={form} />
    </span>
    <p className="min-w-0 flex-1">
      <b>{FORMS[form].bar}.</b> <span className="text-ink-2">{toMake ? FORMS[form].toMake : FORMS[form].means}</span> <LearnLink about={form === 'DIGITAL' ? 'ownership' : 'delivery'} />
    </p>
    {onChange && (
      <button type="button" className="btn btn-soft btn-sm shrink-0" onClick={onChange}>
        Change
      </button>
    )}
  </div>
);
