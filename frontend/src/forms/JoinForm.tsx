import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { colomboToday } from '../shared/age';
import {
  AVAILABILITY,
  DISTRICTS,
  INTERESTS,
  LANGUAGES,
  MIN_PROMOTER_AGE,
  UPLOADS,
} from '../shared/constants';
import { registrationSchema } from '../shared/schemas';
import { CheckGroup, Consent, Field, Sent } from './fields';
import { checkFile } from './files';
import styles from './JoinForm.module.css';
import { handleSubmitError, postForm } from './submit';

type In = z.input<typeof registrationSchema>;
type Out = z.output<typeof registrationSchema>;

const latestBirthday = () => {
  const [y, m, d] = colomboToday().split('-');
  return `${Number(y) - MIN_PROMOTER_AGE}-${m}-${d}`;
};

/** Promotional staff registration. */
export function JoinForm({ titleId }: { titleId: string }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, reset, formState } = useForm<In, unknown, Out>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      name: '',
      dateOfBirth: '',
      phone: '',
      email: '',
      district: '' as In['district'],
      availability: ['WEEKENDS'],
      interests: ['PROMOTIONS'],
      languages: [],
      experience: '',
      heightCm: '',
      whatsappOptIn: true,
      consent: false as unknown as true,
    },
  });
  const { errors, isSubmitting } = formState;

  const preview = useMemo(
    () => (photo && !photoError ? URL.createObjectURL(photo) : null),
    [photo, photoError],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const onSubmit = handleSubmit(async (values) => {
    if (photoError) return;
    setBanner(null);
    try {
      await postForm('/candidates/register', values, { photo });
      setSent(true);
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });

  return (
    <div className="panel" aria-labelledby={titleId} role="region">
      <h3 id={titleId}>Register as promotional staff</h3>
      {sent ? (
        <Sent
          title="You're registered"
          onAgain={() => {
            reset();
            setPhoto(null);
            setSent(false);
          }}
          againLabel="Register someone else"
        >
          We&apos;ll message you on WhatsApp when a matching campaign comes up.
        </Sent>
      ) : (
        <form onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 16 }}>
          <div className="g2">
            <Field id="s-name" label="Full name" required error={errors.name?.message}>
              {(a) => <input {...a} autoComplete="name" {...register('name')} />}
            </Field>
            <Field
              id="s-dob"
              label="Date of birth"
              required
              error={errors.dateOfBirth?.message}
              hint={`You must be ${MIN_PROMOTER_AGE} or older`}
            >
              {(a) => (
                <input
                  {...a}
                  type="date"
                  max={latestBirthday()}
                  min="1940-01-01"
                  autoComplete="bday"
                  {...register('dateOfBirth')}
                />
              )}
            </Field>
          </div>
          <div className="g2">
            <Field id="s-phone" label="WhatsApp number" required error={errors.phone?.message}>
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
            <Field id="s-email" label="Email" error={errors.email?.message}>
              {(a) => <input {...a} type="email" autoComplete="email" {...register('email')} />}
            </Field>
          </div>
          <Field id="s-dist" label="Home district" required error={errors.district?.message}>
            {(a) => (
              <select {...a} {...register('district')}>
                <option value="">Choose your district</option>
                {DISTRICTS.filter((d) => d !== 'Island-wide').map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            )}
          </Field>
          <CheckGroup
            legend="When are you available?"
            name="availability"
            required
            options={AVAILABILITY}
            register={register('availability')}
            error={errors.availability?.message}
          />
          <CheckGroup
            legend="What work interests you?"
            name="interests"
            required
            options={INTERESTS}
            register={register('interests')}
            error={errors.interests?.message}
          />
          <CheckGroup
            legend="Languages"
            name="languages"
            options={LANGUAGES}
            register={register('languages')}
          />
          <Field id="s-exp" label="Previous experience" error={errors.experience?.message}>
            {(a) => (
              <textarea
                {...a}
                placeholder="Promotions, events, customer service, sales"
                {...register('experience')}
              />
            )}
          </Field>
          <div className="g2">
            <Field
              id="s-height"
              label="Height in cm (optional)"
              error={errors.heightCm?.message}
              hint="Some brand campaigns ask for it"
            >
              {(a) => (
                <input
                  {...a}
                  type="number"
                  inputMode="numeric"
                  min={120}
                  max={220}
                  {...register('heightCm')}
                />
              )}
            </Field>
            <div className={styles.photo}>
              {preview && <img src={preview} alt="Your photo" />}
              <Field
                id="s-photo"
                label="Recent photo"
                hint={UPLOADS.photo.label}
                error={photoError ?? undefined}
                className={styles.photoField}
              >
                {(a) => (
                  <input
                    {...a}
                    type="file"
                    accept={UPLOADS.photo.extensions.join(',')}
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      setPhoto(file);
                      setPhotoError(checkFile('photo', file));
                    }}
                  />
                )}
              </Field>
            </div>
          </div>
          <Consent register={register('consent')} error={errors.consent?.message}>
            <label>
              <input type="checkbox" {...register('whatsappOptIn')} />
              Add me to WhatsApp job groups
            </label>
          </Consent>
          {banner && (
            <p className="err" role="alert">
              {banner}
            </p>
          )}
          <button className="btn pri" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Sending…' : 'Register now'}
          </button>
        </form>
      )}
    </div>
  );
}
