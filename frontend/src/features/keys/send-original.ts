import { upload } from '@/lib/api';
import type { AccountKeys } from '@/lib/vault/account-keys';
import type { Bytes } from '@/lib/vault/bytes';
import { lockOriginal } from '@/lib/vault/original';

/** Locks the full-size file on this device and sends it. `id`: the artwork, or the commission. Returns its key. */
export async function sendOriginal(id: string, keys: AccountKeys, file: File, onStep: (step: string) => void): Promise<string> {
  onStep('Locking your original…');
  const { artworkKey, original } = await lockOriginal(keys, id, { name: file.name, type: file.type, bytes: new Uint8Array(await file.arrayBuffer()) as Bytes });
  const { file: locked, ...fields } = original;
  const fd = new FormData();
  for (const [name, value] of Object.entries(fields)) fd.append(name, value);
  fd.append('file', new Blob([locked]), 'original');
  await upload(`/artworks/${id}/original`, fd, (done) => onStep(`Sending the locked original… ${Math.round(done)}%`));
  return artworkKey;
}
