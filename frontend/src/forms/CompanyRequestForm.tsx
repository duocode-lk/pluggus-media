import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import {
  BUDGET_RANGES,
  DISTRICTS,
  SERVICE_NEEDS,
  STAFFING_NEEDS,
  type ServiceNeed,
} from '../shared/constants';
import { serviceRequestSchema } from '../shared/schemas';
import { Consent, Field, Sent } from './fields';
import { handleSubmitError, postForm } from './submit';

type In = z.input<typeof serviceRequestSchema>;
type Out = z.output<typeof serviceRequestSchema>;

const DETAIL_LABEL: Record<ServiceNeed, string> = {
  PERMANENT_STAFF: 'Job description and requirements',
  PART_TIME_STAFF: 'Job description, dates and hours',
  PROMOTION: 'Tell us about your promotion (product, locations, promoters needed)',
  EVENT: 'Tell us about your event (goals, guests, staff needed)',
  ADVERTISING: 'Tell us about your advertising goals (audience, channels)',
};

/** Company request with a segmented "What do you need?" that changes the fields. */
export function CompanyRequestForm({
  initialNeed = 'PERMANENT_STAFF',
}: {
  initialNeed?: ServiceNeed;
}) {
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const { register, handleSubmit, setError, setValue, control, reset, formState } = useForm<
    In,
    unknown,
    Out
  >({
    resolver: zodResolver(serviceRequestSchema),
    defaultValues: {
      need: initialNeed,
      companyName: '',
      contactName: '',
      phone: '',
      email: '',
      roleTitle: '',
      positions: '1',
      startDate: '',
      endDate: '',
      budgetRange: 'Not sure yet',
      district: '' as In['district'],
      detail: '',
      consent: false as unknown as true,
    },
  });
  const { errors, isSubmitting } = formState;
  const need = useWatch({ control, name: 'need' });
  const hiring = STAFFING_NEEDS.includes(need);

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    const data = hiring
      ? { ...values, startDate: '', endDate: '', budgetRange: '' }
      : { ...values, roleTitle: '', positions: '' };
    try {
      await postForm('/service-requests', data);
      setSent(true);
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });

  if (sent) {
    return (
      <div className="panel bordered">
        <Sent
          title="Request received"
          onAgain={() => {
            reset({ need });
            setSent(false);
          }}
          againLabel="Send another request"
        >
          Our team will contact you within one working day.
        </Sent>
      </div>
    );
  }

  return (
    <form className="panel bordered" onSubmit={onSubmit} noValidate aria-label="Company request">
      <div>
        <span
          id="needlbl"
          style={{ display: 'block', fontWeight: 600, fontSize: 14.5, marginBottom: 8 }}
        >
          What do you need?
        </span>
        <div className="seg" role="group" aria-labelledby="needlbl">
          {(Object.entries(SERVICE_NEEDS) as [ServiceNeed, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={need === value}
              onClick={() => setValue('need', value, { shouldValidate: false })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="g2">
        <Field id="c-company" label="Company name" required error={errors.companyName?.message}>
          {(a) => <input {...a} autoComplete="organization" {...register('companyName')} />}
        </Field>
        <Field id="c-contact" label="Contact person" required error={errors.contactName?.message}>
          {(a) => <input {...a} autoComplete="name" {...register('contactName')} />}
        </Field>
      </div>
      <div className="g2">
        <Field id="c-phone" label="Phone" required error={errors.phone?.message}>
          {(a) => (
            <input {...a} type="tel" inputMode="tel" autoComplete="tel" {...register('phone')} />
          )}
        </Field>
        <Field id="c-email" label="Email" required error={errors.email?.message}>
          {(a) => <input {...a} type="email" autoComplete="email" {...register('email')} />}
        </Field>
      </div>
      {hiring ? (
        <div className="g2">
          <Field id="c-role" label="Job title" required error={errors.roleTitle?.message}>
            {(a) => <input {...a} placeholder="e.g. Sales executive" {...register('roleTitle')} />}
          </Field>
          <Field id="c-num" label="Positions" error={errors.positions?.message}>
            {(a) => (
              <input {...a} type="number" inputMode="numeric" min={1} {...register('positions')} />
            )}
          </Field>
        </div>
      ) : (
        <>
          <div className="g2">
            <Field id="c-date" label="Start date" error={errors.startDate?.message}>
              {(a) => <input {...a} type="date" {...register('startDate')} />}
            </Field>
            <Field id="c-end" label="End date" error={errors.endDate?.message}>
              {(a) => <input {...a} type="date" {...register('endDate')} />}
            </Field>
          </div>
          <Field id="c-budget" label="Budget range" error={errors.budgetRange?.message}>
            {(a) => (
              <select {...a} {...register('budgetRange')}>
                {BUDGET_RANGES.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            )}
          </Field>
        </>
      )}
      <Field id="c-loc" label="Location" required error={errors.district?.message}>
        {(a) => (
          <select {...a} {...register('district')}>
            <option value="">Choose a district</option>
            {DISTRICTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        )}
      </Field>
      <Field id="c-detail" label={DETAIL_LABEL[need]} error={errors.detail?.message}>
        {(a) => <textarea {...a} {...register('detail')} />}
      </Field>
      <Consent register={register('consent')} error={errors.consent?.message} />
      {banner && (
        <p className="err" role="alert">
          {banner}
        </p>
      )}
      <button className="btn pri" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Sending…' : 'Send request'}
      </button>
    </form>
  );
}
