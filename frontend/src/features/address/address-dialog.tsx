'use client';
import { Skeleton } from '@/components/skeleton';
import { ErrorBox, Field, Modal } from '@/components/ui';
import { useToast } from '@/lib/toast';
import { PlaceMap } from './place-map';
import { PlaceSearch } from './place-search';
import { missing, placeOf, type Division, type Place } from './types';
import { useDraft } from './use-draft';
import { usePlaces } from './use-places';

export interface AddressDialogProps {
  title: string;
  /** Who gets to see it. */
  note: string;
  place: Place | null;
  onSave: (place: Place) => void;
  onClose: () => void;
}

/** One address: chosen from the lists, searched for, or pressed on the map. */
export function AddressDialog(props: AddressDialogProps) {
  const places = usePlaces();
  return (
    <Modal open onClose={props.onClose} title={props.title} wide>
      {places.data ? <Form {...props} {...places.data} /> : places.error ? <ErrorBox error={places.error} /> : <Skeleton of="form" />}
    </Modal>
  );
}

function Form({ note, place, onSave, onClose, divisions, tiles }: AddressDialogProps & { divisions: Division[]; tiles: string }) {
  const toast = useToast();
  const { d, set, view, looking, districts, district, chooseDivision, chooseDistrict, chooseArea, place: pinAt, find } = useDraft(place, divisions);
  const city = !!district?.city;
  const save = () => {
    const problem = missing(d, city);
    if (problem) return toast(problem, { tone: 'bad' });
    onSave(placeOf(d, city));
    onClose();
  };
  return (
    <div className="space-y-4">
      <p className="-mt-2 text-sm text-muted">{note}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Choice id="division" label="Division" value={d.division} options={divisions.map((x) => x.division)} onChange={chooseDivision} />
        <Choice id="district" label={d.division === 'Dhaka' ? 'City or district' : 'District'} value={d.district} options={districts.map((x) => x.name)} onChange={chooseDistrict} />
        <Choice id="area" label={city ? 'Area' : 'Upazila'} value={d.area} options={district?.areas.map((x) => x.name) ?? []} onChange={chooseArea} />
      </div>
      <div className="space-y-2">
        <PlaceSearch onFound={find} />
        <PlaceMap tiles={tiles} view={view} pin={d.pin} onPin={(at) => void pinAt(at)} />
        <p aria-live="polite" className="flex min-h-4 items-center justify-between gap-3 text-xs text-muted">
          {looking ? 'Finding the address…' : d.pin ? 'Check that the address below is right. You can drag the pin.' : 'Optional: press the map to put a pin exactly where it is.'}
          {d.pin && !looking && (
            <button type="button" className="link shrink-0" onClick={() => set({ pin: null })}>
              Remove pin
            </button>
          )}
        </p>
      </div>
      {city ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
          <Text id="house" label="House no. (optional)" most={30} value={d.house} onChange={(house) => set({ house })} hint="12/A" />
          <Text id="line1" label="Road, block or sector" most={90} value={d.line1} onChange={(line1) => set({ line1 })} hint="Road 3, Block C" />
        </div>
      ) : (
        <Text id="line1" label="Address line 1" most={90} value={d.line1} onChange={(line1) => set({ line1 })} hint="House, road, village" />
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <Text id="line2" label={city ? 'Flat, floor or landmark (optional)' : 'Address line 2 (optional)'} most={60} value={d.line2} onChange={(line2) => set({ line2 })} hint={city ? 'Flat 4B' : 'Union, post office or landmark'} />
        <Text id="postcode" label="Postcode (optional)" most={4} digits value={d.postcode} onChange={(postcode) => set({ postcode })} hint="1216" />
      </div>
      <button type="button" className="btn btn-primary w-full" onClick={save}>
        Save address
      </button>
    </div>
  );
}

function Choice({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <Field label={label} htmlFor={`address-${id}`}>
      <select id={`address-${id}`} className="field disabled:opacity-50" disabled={!options.length} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="" disabled>
          Choose
        </option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </Field>
  );
}

function Text({ id, label, most, digits, value, onChange, hint }: { id: string; label: string; most: number; digits?: boolean; value: string; onChange: (v: string) => void; hint: string }) {
  return (
    <Field label={label} htmlFor={`address-${id}`}>
      <input id={`address-${id}`} className="field" maxLength={most} inputMode={digits ? 'numeric' : undefined} value={value} placeholder={hint} onChange={(e) => onChange(e.target.value)} />
    </Field>
  );
}
