import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { type Resolver, useForm, useWatch } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router';
import type { z } from 'zod';
import { CheckGroup, Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { ApiError } from '../../lib/api';
import { useSeo } from '../../lib/seo';
import {
  CANDIDATE_STATUSES,
  type CandidateInput,
  SOURCES,
  candidateCreate,
  candidateInput,
} from '../../shared/admin';
import { AVAILABILITY, DISTRICTS, GENDERS, INTERESTS, LANGUAGES } from '../../shared/constants';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { Loaded, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';
import type { AdminCandidate, CandidateDetail } from './types';

type In = CandidateInput & { consent?: boolean };
type Out = z.output<typeof candidateInput> & { consent?: true };

const EMPTY: In = {
  name: '',
  phone: '',
  email: '',
  dateOfBirth: '',
  gender: '',
  district: '' as In['district'],
  address: '',
  nicLast4: '',
  languages: [],
  availability: [],
  interests: [],
  experience: '',
  heightCm: '',
  isJobSeeker: false,
  isPromoter: true,
  whatsappOptIn: false,
  source: 'WALK_IN',
  status: 'ACTIVE',
  statusReason: '',
  rating: '',
  consent: false,
};

const toForm = (c: AdminCandidate): In => ({
  name: c.name,
  phone: c.phone,
  email: c.email ?? '',
  dateOfBirth: c.dateOfBirth ?? '',
  gender: c.gender ?? '',
  district: c.district as In['district'],
  address: c.address ?? '',
  nicLast4: c.nicLast4 ?? '',
  languages: c.languages,
  availability: c.availability,
  interests: c.interests,
  experience: c.experience ?? '',
  heightCm: c.heightCm ?? '',
  isJobSeeker: c.isJobSeeker,
  isPromoter: c.isPromoter,
  whatsappOptIn: c.whatsappOptIn,
  source: c.source,
  status: c.status,
  statusReason: c.statusReason ?? '',
  rating: c.rating ?? '',
});

/** /admin/candidates/new and /admin/candidates/:id/edit */
export function CandidateFormPage() {
  const { id } = useParams();
  const query = useAdminQuery<CandidateDetail>(`/candidates/${id}`, Boolean(id));
  useSeo({ title: id ? 'Edit candidate' : 'Add candidate' });
  if (!id) return <CandidateForm initial={EMPTY} />;
  return (
    <Loaded query={query} what="candidate">
      {(d) => <CandidateForm id={id} initial={toForm(d.candidate)} />}
    </Loaded>
  );
}

function CandidateForm({ id, initial }: { id?: string; initial: In }) {
  const navigate = useNavigate();
  const [banner, setBanner] = useState<string | null>(null);
  const [existing, setExisting] = useState<string | null>(null);
  const { register, handleSubmit, setError, control, formState } = useForm<In, unknown, Out>({
    // Adding someone also needs the consent box; editing does not.
    resolver: zodResolver(id ? candidateInput : candidateCreate) as unknown as Resolver<
      In,
      unknown,
      Out
    >,
    defaultValues: initial,
  });
  const { errors, isSubmitting } = formState;
  const status = useWatch({ control, name: 'status' });
  const save = useAdminMutation(
    (v: Out) =>
      id
        ? send<{ id: string }>(`/candidates/${id}`, 'PUT', v)
        : send<{ id: string }>('/candidates', 'POST', v),
    id ? 'Candidate saved' : 'Candidate added',
  );

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    setExisting(null);
    try {
      const res = await save.mutateAsync(values);
      void navigate(`/admin/candidates/${res.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'PHONE_TAKEN') {
        const other = (err.details as { candidateId?: string } | undefined)?.candidateId ?? null;
        setError('phone', { message: err.message });
        setExisting(other);
        return;
      }
      setBanner(handleSubmitError(err, setError));
    }
  });

  return (
    <>
      <PageHead
        title={id ? 'Edit candidate' : 'Add candidate'}
        sub={id ? undefined : 'Someone you met on WhatsApp, at a walk-in or by referral.'}
        back={
          id
            ? { to: `/admin/candidates/${id}`, label: 'Back to profile' }
            : { to: '/admin/candidates', label: 'Candidates' }
        }
      />
      <form onSubmit={onSubmit} noValidate className={ui.form}>
        <section className={ui.panel}>
          <h2>Contact</h2>
          <div className={ui.form}>
            <div className="g2">
              <Field id="c-name" label="Full name" required error={errors.name?.message}>
                {(a) => <input {...a} {...register('name')} />}
              </Field>
              <Field id="c-phone" label="Phone" required error={errors.phone?.message}>
                {(a) => <input {...a} type="tel" inputMode="tel" {...register('phone')} />}
              </Field>
            </div>
            {existing && (
              <p className="hint">
                <Link to={`/admin/candidates/${existing}`}>Open the existing profile</Link>
              </p>
            )}
            <div className="g2">
              <Field id="c-email" label="Email" error={errors.email?.message}>
                {(a) => <input {...a} type="email" {...register('email')} />}
              </Field>
              <Field id="c-district" label="District" required error={errors.district?.message}>
                {(a) => (
                  <select {...a} {...register('district')}>
                    <option value="">Choose…</option>
                    {DISTRICTS.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <Field id="c-address" label="Address" error={errors.address?.message}>
              {(a) => <input {...a} {...register('address')} />}
            </Field>
          </div>
        </section>

        <section className={ui.panel}>
          <h2>About them</h2>
          <div className={ui.form}>
            <div className="g2">
              <Field
                id="c-dob"
                label="Date of birth"
                hint="Promoters must be 18 or over"
                error={errors.dateOfBirth?.message}
              >
                {(a) => <input {...a} type="date" {...register('dateOfBirth')} />}
              </Field>
              <Field id="c-gender" label="Gender" error={errors.gender?.message}>
                {(a) => (
                  <select {...a} {...register('gender')}>
                    <option value="">Not given</option>
                    {Object.entries(GENDERS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <div className="g2">
              <Field id="c-nic" label="NIC, last 4 characters" error={errors.nicLast4?.message}>
                {(a) => <input {...a} maxLength={4} {...register('nicLast4')} />}
              </Field>
              <Field id="c-height" label="Height (cm)" error={errors.heightCm?.message}>
                {(a) => (
                  <input {...a} type="number" inputMode="numeric" {...register('heightCm')} />
                )}
              </Field>
            </div>
            <div className="checks">
              <label>
                <input type="checkbox" {...register('isPromoter')} /> Promoter
              </label>
              <label>
                <input type="checkbox" {...register('isJobSeeker')} /> Job seeker
              </label>
              <label>
                <input type="checkbox" {...register('whatsappOptIn')} /> Happy to get WhatsApp
                messages
              </label>
            </div>
            <CheckGroup
              legend="Languages"
              name="languages"
              options={LANGUAGES}
              register={register('languages')}
            />
            <CheckGroup
              legend="Available"
              name="availability"
              options={AVAILABILITY}
              register={register('availability')}
            />
            <CheckGroup
              legend="Interested in"
              name="interests"
              options={INTERESTS}
              register={register('interests')}
            />
            <Field id="c-exp" label="Experience" error={errors.experience?.message}>
              {(a) => <textarea {...a} rows={3} {...register('experience')} />}
            </Field>
          </div>
        </section>

        <section className={ui.panel}>
          <h2>For the team</h2>
          <div className={ui.form}>
            <div className="g2">
              <Field id="c-source" label="Where they came from" error={errors.source?.message}>
                {(a) => (
                  <select {...a} {...register('source')}>
                    {Object.entries(SOURCES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field id="c-rating" label="Rating" error={errors.rating?.message}>
                {(a) => (
                  <select {...a} {...register('rating')}>
                    <option value="">Not rated</option>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} of 5
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <div className="g2">
              <Field id="c-status" label="Status" error={errors.status?.message}>
                {(a) => (
                  <select {...a} {...register('status')}>
                    {Object.entries(CANDIDATE_STATUSES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              {status !== 'ACTIVE' && (
                <Field id="c-reason" label="Why" required error={errors.statusReason?.message}>
                  {(a) => <input {...a} {...register('statusReason')} />}
                </Field>
              )}
            </div>
            {!id && (
              <div>
                <div className="checks">
                  <label>
                    <input
                      type="checkbox"
                      {...register('consent')}
                      aria-invalid={Boolean(errors.consent)}
                      aria-describedby={errors.consent ? 'c-consent-error' : undefined}
                    />
                    They agreed to the privacy notice
                    <span className="req" aria-hidden="true">
                      {' '}
                      *
                    </span>
                  </label>
                </div>
                {errors.consent && (
                  <span className="field-error" id="c-consent-error" role="alert">
                    {errors.consent.message}
                  </span>
                )}
              </div>
            )}
          </div>
        </section>

        {banner && (
          <p className="err" role="alert">
            {banner}
          </p>
        )}
        <div className={ui.formFoot}>
          <button className="btn pri" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : id ? 'Save changes' : 'Add candidate'}
          </button>
        </div>
      </form>
    </>
  );
}
