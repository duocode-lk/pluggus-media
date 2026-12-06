import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { dateTime, formatPhone } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { STAFF_ROLES, staffCreate, staffUpdate } from '../../shared/admin';
import { ROLES, type Role } from '../../shared/permissions';
import { useToast } from '../ui/toastContext';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { ConfirmButton, Loaded, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';

interface Staff {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string | null;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

const ROLE_HELP: Record<Role, string> = {
  OWNER: 'Everything, including staff and settings',
  MANAGER: 'Everything except staff; reads settings and the activity log',
  RECRUITER: 'Jobs, applications, candidates, companies, requests, reports',
  COORDINATOR: 'Jobs, scheduling and attendance; reports for their own jobs',
};

/** Pluggus staff logins: who can sign in to the dashboard, and as what. */
export function StaffPage() {
  useSeo({ title: 'Staff' });
  const query = useAdminQuery<Staff[]>('/staff');
  const [editing, setEditing] = useState<Staff | 'new' | null>(null);
  const [password, setPassword] = useState<{
    name: string;
    email: string;
    password: string;
  } | null>(null);
  const reset = useAdminMutation((s: Staff) =>
    send<{ password: string }>(`/staff/${s.id}/password`, 'POST'),
  );
  return (
    <>
      <PageHead title="Staff" sub="Who can sign in to this dashboard.">
        <button className="btn pri" type="button" onClick={() => setEditing('new')}>
          Add staff member
        </button>
      </PageHead>
      <Loaded query={query} what="staff">
        {(list) => (
          <table className={ui.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Phone</th>
                <th>Last sign-in</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id} style={s.active ? undefined : { opacity: 0.6 }}>
                  <td data-label="">
                    <b>{s.name}</b>
                    <div className={ui.muted}>
                      {s.email}
                      {!s.active && ' · switched off'}
                    </div>
                  </td>
                  <td data-label="Role">{ROLES[s.role]}</td>
                  <td data-label="Phone">{s.phone ? formatPhone(s.phone) : '—'}</td>
                  <td data-label="Last sign-in">
                    {s.lastLoginAt ? (
                      dateTime(s.lastLoginAt)
                    ) : (
                      <span className={ui.muted}>Never</span>
                    )}
                  </td>
                  <td data-label="" className={ui.num}>
                    <span className={ui.actions} style={{ justifyContent: 'flex-end' }}>
                      <button
                        className={`btn ${ui.small}`}
                        type="button"
                        onClick={() => setEditing(s)}
                      >
                        Edit
                      </button>
                      <ConfirmButton
                        className={`btn ${ui.small}`}
                        label="Reset password"
                        title={`Reset ${s.name}’s password?`}
                        message={
                          <p>
                            They are signed out everywhere and get a new one-time password, shown
                            once on the next screen.
                          </p>
                        }
                        onConfirm={() =>
                          reset
                            .mutateAsync(s)
                            .then((r) =>
                              setPassword({ name: s.name, email: s.email, password: r.password }),
                            )
                        }
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Loaded>
      {editing && (
        <StaffDialog
          staff={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onCreated={(p) => {
            setEditing(null);
            setPassword(p);
          }}
        />
      )}
      {password && <PasswordDialog {...password} onClose={() => setPassword(null)} />}
    </>
  );
}

type Values = z.input<typeof staffUpdate> & { email: string };

function StaffDialog({
  staff,
  onClose,
  onCreated,
}: {
  staff: Staff | null;
  onClose: () => void;
  onCreated: (p: { name: string; email: string; password: string }) => void;
}) {
  const { user } = useAuth();
  const self = staff?.id === user?.id;
  const [banner, setBanner] = useState<string | null>(null);
  const schema = staff ? staffUpdate : staffCreate;
  const { register, handleSubmit, setError, formState, control } = useForm<Values>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      name: staff?.name ?? '',
      email: staff?.email ?? '',
      role: staff?.role ?? 'RECRUITER',
      phone: staff?.phone ?? '',
      active: staff?.active ?? true,
    },
  });
  const save = useAdminMutation(
    (v: Values) =>
      staff
        ? send(`/staff/${staff.id}`, 'PATCH', {
            name: v.name,
            role: v.role,
            phone: v.phone,
            active: v.active,
          })
        : send<{ user: Staff; password: string }>('/staff', 'POST', {
            name: v.name,
            email: v.email,
            role: v.role,
            phone: v.phone,
          }),
    staff ? 'Saved' : 'Staff member added',
  );
  const role = useWatch({ control, name: 'role' }) as Role;
  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      const r = await save.mutateAsync(v);
      if (staff) onClose();
      else
        onCreated({ name: v.name, email: v.email, password: (r as { password: string }).password });
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });
  const { errors } = formState;
  return (
    <Dialog open onClose={onClose} title={staff ? `Edit ${staff.name}` : 'Add staff member'}>
      <form onSubmit={onSubmit} noValidate className={ui.form}>
        <Field id="st-name" label="Name" error={errors.name?.message}>
          {(a) => <input {...a} autoComplete="off" {...register('name')} />}
        </Field>
        {!staff && (
          <Field id="st-email" label="Email (used to sign in)" error={errors.email?.message}>
            {(a) => <input {...a} type="email" autoComplete="off" {...register('email')} />}
          </Field>
        )}
        <Field
          id="st-role"
          label="Role"
          hint={self ? 'You can’t change your own role.' : ROLE_HELP[role]}
          error={errors.role?.message}
        >
          {(a) => (
            <select {...a} {...register('role')}>
              {STAFF_ROLES.filter((r) => !self || r === staff?.role).map((r) => (
                <option key={r} value={r}>
                  {ROLES[r]}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field id="st-phone" label="Phone (optional)" error={errors.phone?.message}>
          {(a) => <input {...a} type="tel" inputMode="tel" {...register('phone')} />}
        </Field>
        {staff && !self && (
          <div className="checks">
            <label>
              <input type="checkbox" {...register('active')} /> Can sign in
            </label>
          </div>
        )}
        {banner && (
          <p className="err" role="alert">
            {banner}
          </p>
        )}
        <div className={ui.dialogActions}>
          <button className="btn pri" type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? 'Saving…' : staff ? 'Save' : 'Add and make password'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** The one-time password, shown once. It is not stored anywhere it could be read again. */
function PasswordDialog({
  name,
  email,
  password,
  onClose,
}: {
  name: string;
  email: string;
  password: string;
  onClose: () => void;
}) {
  const toast = useToast();
  return (
    <Dialog open onClose={onClose} title={`Password for ${name}`} subtitle="Shown only this once">
      <div className={ui.form}>
        <p>
          Give it to {name.split(' ')[0]} in person or by phone, not in a group chat. They sign in
          with <b>{email}</b> and should change it under “Your account”.
        </p>
        <input
          readOnly
          aria-label="One-time password"
          value={password}
          onFocus={(e) => e.target.select()}
          style={{ fontFamily: 'ui-monospace, monospace', fontSize: 20, textAlign: 'center' }}
        />
        <div className={ui.dialogActions}>
          <button
            className="btn"
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(password).then(
                () => toast('Password copied'),
                () => toast('Copy failed. Select it and copy.', 'error'),
              )
            }
          >
            Copy
          </button>
          <button className="btn pri" type="button" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Dialog>
  );
}
