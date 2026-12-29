'use client';
import { Skeleton } from '@/components/skeleton';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, StatusPill, TableCard } from '@/components/admin';
import { Busy, ErrorBox, Field, Modal } from '@/components/ui';
import { del, get, patch, post } from '@/lib/api';
import { ROLE_LABEL, useStaff, type Permission, type Role } from '@/lib/auth';
import { dateTime } from '@/lib/format';
import { useToast } from '@/lib/toast';

interface StaffRow {
  id: string;
  email: string;
  username: string;
  displayName: string;
  phone: string | null;
  role: Exclude<Role, 'USER'>;
  permissions: Permission[];
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface Catalogue {
  permissions: { key: Permission; label: string }[];
  defaults: Permission[];
}

/** Returned after creating an account or resetting a password. */
interface Credentials extends StaffRow {
  emailed: boolean;
  tempPassword?: string;
}

type Kind = 'STAFF' | 'SUPER_ADMIN';
interface Form {
  username: string;
  displayName: string;
  email: string;
  phone: string;
  role: Kind;
  permissions: Permission[];
  isActive: boolean;
}

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; row: StaffRow }
  | { kind: 'reset'; row: StaffRow }
  | { kind: 'delete'; row: StaffRow }
  | { kind: 'credentials'; data: Credentials; reason: 'created' | 'reset' };

const blank = (defaults: Permission[]): Form => ({
  username: '',
  displayName: '',
  email: '',
  phone: '',
  role: 'STAFF',
  permissions: defaults,
  isActive: true,
});

/** Some permissions only make sense together, as on the server. */
const NEEDS: Partial<Record<Permission, Permission>> = { 'members.ban': 'members', 'disputes.decide': 'disputes', 'orders.refund': 'orders' };

function PermissionPicker({
  catalogue,
  value,
  onChange,
}: {
  catalogue: Catalogue;
  value: Permission[];
  onChange: (v: Permission[]) => void;
}) {
  const toggle = (p: Permission, on: boolean) => {
    const set = new Set(value);
    if (on) {
      set.add(p);
      const needs = NEEDS[p];
      if (needs) set.add(needs);
    } else {
      set.delete(p);
      // Turning off a base permission also turns off what depends on it.
      for (const [child, parent] of Object.entries(NEEDS)) if (parent === p) set.delete(child as Permission);
    }
    onChange(catalogue.permissions.map((x) => x.key).filter((k) => set.has(k)));
  };
  return (
    <fieldset>
      <div className="mb-2 flex items-center justify-between gap-2">
        <legend className="label mb-0">What they can do</legend>
        <button type="button" className="text-xs font-semibold text-primary" onClick={() => onChange(catalogue.defaults)}>
          Reset to default
        </button>
      </div>
      <div className="grid grid-cols-1 gap-1.5 rounded-2xl bg-surface-2 p-3 sm:grid-cols-2">
        {catalogue.permissions.map((p) => (
          <label key={p.key} className="flex items-start gap-2 rounded-xl p-1.5 text-sm hover:bg-raised">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
              checked={value.includes(p.key)}
              onChange={(e) => toggle(p.key, e.target.checked)}
            />
            <span>
              {p.label}
              {catalogue.defaults.includes(p.key) && <span className="ml-1 text-xs text-muted">(default)</span>}
            </span>
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-xs text-muted">Everyone can see the dashboard. Only super admins manage staff.</p>
    </fieldset>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const toast = useToast();
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2">
      <div className="min-w-0">
        <p className="text-xs text-muted">{label}</p>
        <p className="break-all font-mono text-sm font-semibold">{value}</p>
      </div>
      <button
        type="button"
        className="btn btn-soft btn-sm shrink-0"
        onClick={() => void navigator.clipboard.writeText(value).then(() => toast('Copied', { tone: 'good' }))}
      >
        Copy
      </button>
    </div>
  );
}

export default function StaffPage() {
  const { me } = useStaff();
  const qc = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [form, setForm] = useState<Form>(blank([]));

  const q = useQuery({ queryKey: ['staff'], queryFn: () => get<StaffRow[]>('/admin-users') });
  const cat = useQuery({ queryKey: ['staff-permissions'], queryFn: () => get<Catalogue>('/admin-users/permissions'), staleTime: Infinity });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['staff'] });

  const createM = useMutation({
    mutationFn: () =>
      post<Credentials>('/admin-users', {
        username: form.username,
        displayName: form.displayName,
        email: form.email,
        phone: form.phone,
        role: form.role,
        ...(form.role === 'STAFF' ? { permissions: form.permissions } : {}),
      }),
    onSuccess: (data) => {
      refresh();
      setDialog({ kind: 'credentials', data, reason: 'created' });
    },
  });
  const editM = useMutation({
    mutationFn: (row: StaffRow) =>
      patch<StaffRow>(`/admin-users/${row.id}`, {
        displayName: form.displayName,
        email: form.email,
        phone: form.phone,
        ...(row.id !== me?.id ? { role: form.role, isActive: form.isActive } : {}),
        ...(form.role === 'STAFF' ? { permissions: form.permissions } : {}),
      }),
    onSuccess: () => {
      toast('Saved. Changes apply right away.', { tone: 'good' });
      setDialog(null);
      refresh();
    },
  });
  const resetM = useMutation({
    mutationFn: (row: StaffRow) => post<Credentials>(`/admin-users/${row.id}/reset-password`),
    onSuccess: (data) => {
      refresh();
      setDialog({ kind: 'credentials', data, reason: 'reset' });
    },
  });
  const deleteM = useMutation({
    mutationFn: (row: StaffRow) => del(`/admin-users/${row.id}`),
    onSuccess: () => {
      toast('Staff account deleted', { tone: 'good' });
      setDialog(null);
      refresh();
    },
  });

  const openCreate = () => {
    setForm(blank(cat.data?.defaults ?? []));
    createM.reset();
    setDialog({ kind: 'create' });
  };
  const openEdit = (row: StaffRow) => {
    setForm({
      username: row.username,
      displayName: row.displayName,
      email: row.email,
      phone: row.phone ?? '',
      role: row.role,
      permissions: row.role === 'STAFF' ? row.permissions : (cat.data?.defaults ?? []),
      isActive: row.isActive,
    });
    editM.reset();
    setDialog({ kind: 'edit', row });
  };

  const rows = q.data ?? [];
  const label = (p: Permission) => cat.data?.permissions.find((x) => x.key === p)?.label ?? p;

  const fields = (editing?: StaffRow) => (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="Full name" htmlFor="s-name">
          <input id="s-name" className="field" required maxLength={60} autoComplete="off" value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
        </Field>
        <Field label="Username" htmlFor="s-username" hint={editing ? "Usernames can't be changed." : '3–30 letters, numbers, dots or underscores.'}>
          <input
            id="s-username"
            className="field"
            required
            disabled={!!editing}
            pattern="[a-z0-9][a-z0-9._]{1,28}[a-z0-9]"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9._]/g, '') })}
          />
        </Field>
        <Field label="Gmail address" htmlFor="s-email" hint={editing ? undefined : 'The username and a temporary password are sent here.'}>
          <input id="s-email" className="field" type="email" required maxLength={254} autoComplete="off" placeholder="name@gmail.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value.trim() })} />
        </Field>
        <Field label="Phone number" htmlFor="s-phone">
          <input id="s-phone" className="field" type="tel" required inputMode="tel" autoComplete="off" placeholder="+8801XXXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
      </div>
      {editing?.id !== me?.id && (
        <Field label="Account type" htmlFor="s-role">
          <select id="s-role" className="field" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Kind })}>
            <option value="STAFF">Staff: only the access you choose below</option>
            <option value="SUPER_ADMIN">Super admin: full access, can manage staff</option>
          </select>
        </Field>
      )}
      {form.role === 'STAFF' && cat.data && (
        <PermissionPicker catalogue={cat.data} value={form.permissions} onChange={(permissions) => setForm({ ...form, permissions })} />
      )}
      {editing && editing.id !== me?.id && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-primary" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          Account active (turn off to block sign-in right away)
        </label>
      )}
    </>
  );

  return (
    <div>
      <PageHeader
        title="Staff"
        note="Add staff and super admins, and choose what each staff member can do. New staff get a username and temporary password by email."
        action={
          <button className="btn btn-primary" onClick={openCreate} disabled={!cat.data}>
            Add staff
          </button>
        }
      />
      <ErrorBox error={q.error ?? cat.error} />
      {q.isLoading ? (
        <Skeleton of="table" />
      ) : (
        <TableCard empty={rows.length === 0}>
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>Access</th>
              <th>Last sign in</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id}>
                <td className="main">
                  {s.displayName}
                  <span className="block text-xs font-normal text-muted">
                    @{s.username}
                    {s.id === me?.id ? ' · you' : ''}
                  </span>
                </td>
                <td data-label="Contact" className="wide">
                  <span className="block break-all">{s.email}</span>
                  {s.phone && <span className="block text-xs text-muted">{s.phone}</span>}
                </td>
                <td data-label="Access" className="wide">
                  <span className="font-semibold">{ROLE_LABEL[s.role]}</span>
                  {!s.isActive && (
                    <span className="ml-1">
                      <StatusPill status="CLOSED" label="Inactive" />
                    </span>
                  )}
                  {s.mustChangePassword && s.isActive && <span className="ml-1 pill bg-warn-soft text-warn">Hasn&apos;t signed in yet</span>}
                  <span className="block text-xs text-muted">
                    {s.role === 'SUPER_ADMIN'
                      ? 'Everything'
                      : s.permissions.length
                        ? s.permissions.map(label).join(' · ')
                        : 'Dashboard only'}
                  </span>
                </td>
                <td data-label="Last sign in">{s.lastLoginAt ? dateTime(s.lastLoginAt) : 'Never'}</td>
                <td className="actions">
                  <div className="flex flex-wrap gap-1">
                    <button className="btn btn-soft btn-sm" onClick={() => openEdit(s)} disabled={!cat.data}>
                      Edit
                    </button>
                    {s.id !== me?.id && (
                      <>
                        <button className="btn btn-ghost btn-sm" onClick={() => { resetM.reset(); setDialog({ kind: 'reset', row: s }); }}>
                          Reset password
                        </button>
                        <button className="btn btn-ghost btn-sm text-bad" onClick={() => { deleteM.reset(); setDialog({ kind: 'delete', row: s }); }}>
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}

      <Modal open={dialog?.kind === 'create'} onClose={() => setDialog(null)} title="Add staff" wide>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createM.mutate();
          }}
        >
          {fields()}
          <ErrorBox error={createM.error} />
          <button className="btn btn-primary w-full" disabled={createM.isPending}>
            <Busy on={createM.isPending} label="Creating…">
              Create account and send sign-in details
            </Busy>
          </button>
        </form>
      </Modal>

      <Modal open={dialog?.kind === 'edit'} onClose={() => setDialog(null)} title="Edit staff account" wide>
        {dialog?.kind === 'edit' && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              editM.mutate(dialog.row);
            }}
          >
            {fields(dialog.row)}
            <ErrorBox error={editM.error} />
            <button className="btn btn-primary w-full" disabled={editM.isPending}>
              <Busy on={editM.isPending}>
                Save
              </Busy>
            </button>
          </form>
        )}
      </Modal>

      <Modal open={dialog?.kind === 'reset'} onClose={() => setDialog(null)} title="Reset password?">
        {dialog?.kind === 'reset' && (
          <div className="space-y-4">
            <p className="text-sm text-ink-2">
              {dialog.row.displayName} (@{dialog.row.username}) gets a new temporary password at <b className="break-all">{dialog.row.email}</b> and is
              signed out everywhere. They choose a new password when they next sign in.
            </p>
            <ErrorBox error={resetM.error} />
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={resetM.isPending} onClick={() => resetM.mutate(dialog.row)}>
                <Busy on={resetM.isPending}>
                  Reset password
                </Busy>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={dialog?.kind === 'credentials'} onClose={() => setDialog(null)} title={dialog?.kind === 'credentials' && dialog.reason === 'reset' ? 'Password reset' : 'Staff account created'}>
        {dialog?.kind === 'credentials' && (
          <div className="space-y-4">
            {dialog.data.emailed ? (
              <p className="text-sm text-ink-2">
                We emailed the username and a temporary password to <b className="break-all">{dialog.data.email}</b>. They&apos;ll choose their own
                password when they sign in.
              </p>
            ) : (
              <>
                <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm text-warn">
                  Email sending isn&apos;t set up yet, so nothing was emailed. Send these details to {dialog.data.displayName} privately (for example
                  by WhatsApp to {dialog.data.phone ?? 'their phone'}). This password is shown only once.
                </p>
                <div className="space-y-2 rounded-2xl bg-surface-2 p-3">
                  <CopyRow label="Username" value={dialog.data.username} />
                  <CopyRow label="Temporary password" value={dialog.data.tempPassword ?? ''} />
                </div>
              </>
            )}
            <button className="btn btn-primary w-full" onClick={() => setDialog(null)}>
              Done
            </button>
          </div>
        )}
      </Modal>

      <Modal open={dialog?.kind === 'delete'} onClose={() => setDialog(null)} title="Delete this staff account?">
        {dialog?.kind === 'delete' && (
          <div className="space-y-4">
            <p className="text-sm text-ink-2">
              {dialog.row.displayName} (@{dialog.row.username}) can no longer sign in. Accounts that have done anything recorded in the audit log
              can&apos;t be deleted: turn off &quot;Account active&quot; instead.
            </p>
            <ErrorBox error={deleteM.error} />
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button className="btn btn-danger" disabled={deleteM.isPending} onClick={() => deleteM.mutate(dialog.row)}>
                <Busy on={deleteM.isPending}>
                  Delete
                </Busy>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
