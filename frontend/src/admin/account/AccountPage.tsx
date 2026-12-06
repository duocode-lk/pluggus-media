import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { apiFetch } from '../../lib/api';
import { endSession } from '../../lib/session';
import { useSeo } from '../../lib/seo';
import { type PasswordChange, passwordChange } from '../../shared/admin';
import { ROLES } from '../../shared/permissions';
import { useToast } from '../ui/toastContext';
import { useAuth } from '../useAuth';
import { Facts, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';

/** Who you are signed in as, and changing your password. */
export function AccountPage() {
  useSeo({ title: 'Your account' });
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<PasswordChange>({
    resolver: zodResolver(passwordChange),
    defaultValues: { current: '', next: '', confirm: '' },
  });
  const { errors, isSubmitting } = formState;
  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      await apiFetch('/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(v),
      });
      // Every session ended on the server, this one too.
      endSession();
      toast('Password changed. Sign in with your new password.');
      void navigate('/admin/login', { replace: true });
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });
  if (!user) return null;
  return (
    <>
      <PageHead title="Your account" />
      <div className={ui.grid2}>
        <section className={ui.panel}>
          <h2>Change password</h2>
          <form onSubmit={onSubmit} noValidate className={ui.form}>
            {/* Lets password managers file the new password under the right login. */}
            <input
              type="email"
              name="username"
              autoComplete="username"
              value={user.email}
              readOnly
              hidden
            />
            <Field id="pw-current" label="Current password" error={errors.current?.message}>
              {(a) => (
                <input
                  {...a}
                  type="password"
                  autoComplete="current-password"
                  {...register('current')}
                />
              )}
            </Field>
            <Field
              id="pw-next"
              label="New password"
              hint="At least 10 characters. A short sentence is easy to remember."
              error={errors.next?.message}
            >
              {(a) => (
                <input {...a} type="password" autoComplete="new-password" {...register('next')} />
              )}
            </Field>
            <Field id="pw-confirm" label="New password again" error={errors.confirm?.message}>
              {(a) => (
                <input
                  {...a}
                  type="password"
                  autoComplete="new-password"
                  {...register('confirm')}
                />
              )}
            </Field>
            {banner && (
              <p className="err" role="alert">
                {banner}
              </p>
            )}
            <p className={ui.muted}>
              You’ll be signed out on every device and asked to sign in again.
            </p>
            <div className={ui.formFoot}>
              <button className="btn pri" type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Changing…' : 'Change password'}
              </button>
            </div>
          </form>
        </section>
        <section className={ui.panel}>
          <h2>Signed in as</h2>
          <Facts
            items={[
              ['Name', user.name],
              ['Email', user.email],
              ['Role', ROLES[user.role]],
            ]}
          />
          <p className={ui.muted} style={{ marginTop: 12 }}>
            To change your name or role, ask the owner.
          </p>
        </section>
      </div>
    </>
  );
}
