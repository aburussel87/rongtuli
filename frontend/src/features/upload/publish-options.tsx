'use client';
import { Field } from '@/components/ui';
import type { UploadFields } from './form-state';
import type { UploadState } from './use-upload-form';

export function PublishOptions({ form, set }: Pick<UploadState, 'form' | 'set'>) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Licence" htmlFor="licence">
          <select id="licence" className="field" value={form.licence} onChange={(e) => set('licence', e.target.value as UploadFields['licence'])}>
            <option value="PERSONAL">Personal use only</option>
            <option value="COMMERCIAL_ON_REQUEST">Commercial use on request</option>
            <option value="COMMERCIAL">Personal and commercial use</option>
          </select>
        </Field>
        <Field label="Ships from" htmlFor="shipsFrom">
          <input id="shipsFrom" className="field" maxLength={80} value={form.shipsFrom} onChange={(e) => set('shipsFrom', e.target.value)} placeholder="Lagos, Nigeria" />
        </Field>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.allowComments} onChange={(e) => set('allowComments', e.target.checked)} />
          Allow comments
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.isMature} onChange={(e) => set('isMature', e.target.checked)} />
          Mark as mature (hidden by default)
        </label>
      </div>
    </>
  );
}
