'use client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Avatar, Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { patch } from '@/lib/api';
import { useToast } from '@/lib/toast';
import type { Profile } from '@/lib/types';
import { ImageButton } from './image-button';

/** Everything people see on a profile, edited on the profile itself. Photos are positioned first and save on their own. */
function EditProfileForm({ p, onClose }: { p: Profile; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  // Filled once, so a new photo arriving doesn't wipe what's being typed.
  const [form, setForm] = useState({ displayName: p.displayName, bio: p.bio ?? '', location: p.location ?? '' });
  const refresh = () => {
    for (const key of ['profile', 'my-profile', 'me']) void qc.invalidateQueries({ queryKey: [key] });
  };
  const save = useMutation({
    mutationFn: () => patch('/me/profile', form),
    onSuccess: () => {
      toast('Profile saved', { tone: 'good' });
      refresh();
      onClose();
    },
  });
  return (
    <>
      <div className="mb-5 overflow-hidden rounded-2xl bg-surface-2">
        <div className="relative h-28 bg-linear-to-r from-primary-soft to-surface-2 sm:h-36">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.bannerUrl && <img src={p.bannerUrl} alt="" className="h-full w-full object-cover" />}
          <div className="absolute bottom-2 right-2">
            <ImageButton kind="banner" label="Change banner" onDone={refresh} />
          </div>
        </div>
        <div className="flex items-center gap-4 p-4">
          <Avatar name={p.displayName} username={p.username} url={p.avatarUrl} size={64} />
          <ImageButton kind="avatar" label="Change photo" onDone={refresh} />
        </div>
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Display name" htmlFor="displayName">
            <input id="displayName" className="field" required minLength={2} maxLength={60} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
          </Field>
          <Field label="Location" htmlFor="location">
            <input id="location" className="field" maxLength={80} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="City, country" />
          </Field>
        </div>
        <Field label="Bio" htmlFor="bio" hint={`${form.bio.length}/500`}>
          <textarea id="bio" className="field" rows={4} maxLength={500} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="What do you make? What inspires you?" />
        </Field>
        <ErrorBox error={save.error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" disabled={save.isPending}>
            <Busy on={save.isPending}>
              Save profile
            </Busy>
          </button>
        </div>
      </form>
    </>
  );
}

export function EditProfileButton({ p }: { p: Profile }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button className="btn btn-soft" onClick={() => setOpen(true)}>
        Edit profile
      </button>
      <Modal open={open} onClose={close} title="Edit profile" wide>
        <EditProfileForm p={p} onClose={close} />
      </Modal>
    </>
  );
}
