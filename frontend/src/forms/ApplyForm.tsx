import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { UPLOADS } from '../shared/constants';
import { applicationSchema } from '../shared/schemas';
import { Consent, Field, Sent } from './fields';
import { checkFile } from './files';
import { handleSubmitError, postForm } from './submit';

type In = z.input<typeof applicationSchema>;
type Out = z.output<typeof applicationSchema>;

/** Apply for one job. Used inline on the job page and in the dialog on job cards. */
export function ApplyForm({
  jobSlug,
  idPrefix = 'a',
  onSent,
}: {
  jobSlug: string;
  idPrefix?: string;
  onSent?: () => void;
}) {
  const [cv, setCv] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, reset, formState } = useForm<In, unknown, Out>({
    resolver: zodResolver(applicationSchema),
    defaultValues: {
      jobSlug,
      name: '',
      phone: '',
      email: '',
      message: '',
      consent: false as unknown as true,
    },
  });
  const { errors, isSubmitting } = formState;
  const id = (f: string) => `${idPrefix}-${f}`;

  const onSubmit = handleSubmit(async (values) => {
    if (cvError) return;
    setBanner(null);
    try {
      await postForm('/applications', values, { cv });
      setSent(true);
      onSent?.();
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });

  if (sent) {
    return (
      <Sent
        title="Application sent"
        onAgain={() => {
          reset();
          setCv(null);
          setSent(false);
        }}
        againLabel="Apply again"
      >
        We&apos;ll contact you on WhatsApp if you&apos;re shortlisted.
      </Sent>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 16 }}>
      <Field id={id('name')} label="Full name" required error={errors.name?.message}>
        {(a) => <input {...a} autoComplete="name" {...register('name')} />}
      </Field>
      <div className="g2">
        <Field id={id('phone')} label="WhatsApp number" required error={errors.phone?.message}>
          {(a) => (
            <input
              {...a}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="07X XXX XXXX"
              {...register('phone')}
            />
          )}
        </Field>
        <Field id={id('email')} label="Email" error={errors.email?.message}>
          {(a) => <input {...a} type="email" autoComplete="email" {...register('email')} />}
        </Field>
      </div>
      <Field
        id={id('cv')}
        label="CV (PDF or Word)"
        hint={UPLOADS.cv.label}
        error={cvError ?? undefined}
      >
        {(a) => (
          <input
            {...a}
            type="file"
            accept={UPLOADS.cv.extensions.join(',')}
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              setCv(file);
              setCvError(checkFile('cv', file));
            }}
          />
        )}
      </Field>
      <Field id={id('message')} label="Why are you a good fit?" error={errors.message?.message}>
        {(a) => <textarea {...a} {...register('message')} />}
      </Field>
      <Consent register={register('consent')} error={errors.consent?.message} />
      {banner && (
        <p className="err" role="alert">
          {banner}
        </p>
      )}
      <button className="btn pri" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Submit application'}
      </button>
    </form>
  );
}
