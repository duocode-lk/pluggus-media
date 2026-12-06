import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import { Field } from '../forms/fields';
import { ApiError } from '../lib/api';
import { useSeo } from '../lib/seo';
import { safeNext, useAuth } from './useAuth';
import styles from './LoginPage.module.css';

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address')
    .pipe(z.email('Enter a valid email address')),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function LoginPage() {
  useSeo({ title: 'Staff sign in' });
  const auth = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', remember: false },
  });
  const { errors, isSubmitting } = formState;

  if (auth.status === 'signed-in') return <Navigate to={next} replace />;

  const onSubmit = handleSubmit(async ({ email, password, remember }) => {
    setBanner(null);
    try {
      await auth.login(email, password, remember);
      void navigate(next, { replace: true });
    } catch (err) {
      setBanner(
        err instanceof ApiError
          ? err.message
          : "We couldn't sign you in just now. Please try again.",
      );
    }
  });

  return (
    <main className={styles.page} id="main">
      <div className={styles.card}>
        <img className={styles.logo} src="/logo.webp" alt="Pluggus Media" width={132} height={60} />
        <h1>Staff sign in</h1>
        <p className={styles.sub}>For the Pluggus Media team.</p>
        <form onSubmit={onSubmit} noValidate className={styles.form}>
          <Field id="email" label="Email" error={errors.email?.message}>
            {(a) => (
              <input {...a} type="email" autoComplete="username" autoFocus {...register('email')} />
            )}
          </Field>
          <Field id="password" label="Password" error={errors.password?.message}>
            {(a) => (
              <input
                {...a}
                type="password"
                autoComplete="current-password"
                {...register('password')}
              />
            )}
          </Field>
          <label className={styles.remember}>
            <input type="checkbox" {...register('remember')} /> Keep me signed in for 7 days
          </label>
          {banner && (
            <p className="err" role="alert">
              {banner}
            </p>
          )}
          <button className="btn pri" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className={styles.note}>
          Only tick “keep me signed in” on your own device. <a href="/">Back to the website</a>
        </p>
      </div>
    </main>
  );
}
