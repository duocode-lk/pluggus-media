import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { JobCard } from '../../jobs/JobCard';
import { useSeo } from '../../lib/seo';
import { type JobInput, type JobValues, jobInput } from '../../shared/admin';
import { formatLKR } from '../../lib/format';
import { DISTRICTS, JOB_TYPES, PAY_BASES, PAY_SUFFIX, WORKING_DAYS } from '../../shared/constants';
import { jobDuration } from '../../shared/duration';
import {
  type CompanyOption,
  send,
  useAdminMutation,
  useAdminQuery,
  useCompanyOptions,
  useStaffOptions,
} from '../ui/api';
import { Loaded, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';
import { CustomDates } from './CustomDates';
import { type PayDefaults, defaultRates } from './payDefaults';
import type { AdminJob, JobDetail } from './types';

const EMPTY: JobInput = {
  title: '',
  companyId: '',
  ownerId: '',
  type: 'PART_TIME',
  description: '',
  requirements: '',
  district: '' as JobInput['district'],
  siteAddress: '',
  startDate: '',
  endDate: '',
  workingDays: 'EVERY_DAY',
  customDates: [],
  shiftStart: '',
  shiftEnd: '',
  peoplePerDay: '',
  payBasis: 'PER_DAY',
  payRate: '',
  clientRate: '',
  closingDate: '',
  isFeatured: false,
};

const toForm = (j: AdminJob): JobInput => ({
  title: j.title,
  companyId: j.company?.id ?? '',
  ownerId: j.owner?.id ?? '',
  type: j.type,
  description: j.description,
  requirements: j.requirements ?? '',
  district: j.district as JobInput['district'],
  siteAddress: j.siteAddress ?? '',
  startDate: j.startDate ?? '',
  endDate: j.endDate ?? '',
  workingDays: j.workingDays,
  customDates: j.customDates,
  shiftStart: j.shiftStart ?? '',
  shiftEnd: j.shiftEnd ?? '',
  peoplePerDay: j.peoplePerDay ?? '',
  payBasis: j.payBasis,
  payRate: j.payRate,
  clientRate: j.clientRate ?? '',
  closingDate: j.closingDate ?? '',
  isFeatured: j.isFeatured,
});

/** /admin/jobs/new and /admin/jobs/:id/edit */
export function JobFormPage() {
  const { id } = useParams();
  const query = useAdminQuery<JobDetail>(`/jobs/${id}`, Boolean(id));
  useSeo({ title: id ? 'Edit job' : 'New job' });
  const [search] = useSearchParams();
  if (!id) return <JobForm initial={{ ...EMPTY, companyId: search.get('companyId') ?? '' }} />;
  return (
    <Loaded query={query} what="job">
      {(d) => <JobForm id={id} initial={toForm(d.job)} status={d.job.status} />}
    </Loaded>
  );
}

function JobForm({ id, initial, status }: { id?: string; initial: JobInput; status?: string }) {
  const navigate = useNavigate();
  const staff = useStaffOptions();
  const companies = useCompanyOptions();
  const [banner, setBanner] = useState<string | null>(null);
  const [preview, setPreview] = useState<JobValues | null>(null);
  const { register, handleSubmit, setError, control, setValue, getValues, trigger, formState } =
    useForm<JobInput, unknown, JobValues>({
      resolver: zodResolver(jobInput),
      defaultValues: initial,
    });
  const { errors, isSubmitting } = formState;
  const workingDays = useWatch({ control, name: 'workingDays' });
  const payBasis = useWatch({ control, name: 'payBasis' });
  const defaults = useAdminQuery<PayDefaults>('/settings/pay-defaults');
  const suggested = defaultRates(defaults.data, payBasis);
  const useDefaults = () => {
    if (!suggested) return;
    setValue('payRate', suggested.pay, { shouldDirty: true, shouldValidate: true });
    setValue('clientRate', suggested.client, { shouldDirty: true, shouldValidate: true });
  };
  // A new job starts at the default rates once they arrive (only if nothing was typed yet).
  useEffect(() => {
    if (id || !suggested) return;
    if (getValues('payRate') === '' && getValues('clientRate') === '') {
      setValue('payRate', suggested.pay);
      setValue('clientRate', suggested.client);
    }
  }, [id, suggested, getValues, setValue]);
  const save = useAdminMutation(
    (v: JobValues) =>
      id ? send<{ id: string }>(`/jobs/${id}`, 'PUT', v) : send<{ id: string }>('/jobs', 'POST', v),
    id ? 'Job saved' : 'Draft job created',
  );

  const onSubmit = handleSubmit(async (values) => {
    setBanner(null);
    try {
      const res = await save.mutateAsync(values);
      void navigate(`/admin/jobs/${res.id}`);
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });

  const showPreview = async () => {
    if (await trigger()) setPreview(jobInput.parse(getValues()));
  };

  return (
    <>
      <PageHead
        title={id ? 'Edit job' : 'New job'}
        sub={id ? undefined : 'Saved as a draft. Publish it from the job page when it is ready.'}
        back={
          id
            ? { to: `/admin/jobs/${id}`, label: 'Back to job' }
            : { to: '/admin/jobs', label: 'Jobs' }
        }
      />
      <form onSubmit={onSubmit} noValidate className={ui.form}>
        <section className={ui.panel}>
          <h2>The job</h2>
          <div className={ui.form}>
            <Field id="j-title" label="Job title" required error={errors.title?.message}>
              {(a) => <input {...a} {...register('title')} />}
            </Field>
            <div className="g2">
              <Field id="j-type" label="Type" required error={errors.type?.message}>
                {(a) => (
                  <select {...a} {...register('type')}>
                    {Object.entries(JOB_TYPES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field
                id="j-company"
                label="Client or employer"
                hint="Leave empty for Pluggus Media's own vacancies"
                error={errors.companyId?.message}
              >
                {(a) => (
                  <select {...a} {...register('companyId')}>
                    <option value="">None</option>
                    {companies.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <Field id="j-desc" label="Description" required error={errors.description?.message}>
              {(a) => <textarea {...a} rows={6} {...register('description')} />}
            </Field>
            <Field id="j-req" label="Requirements" error={errors.requirements?.message}>
              {(a) => <textarea {...a} rows={3} {...register('requirements')} />}
            </Field>
            <div className="g2">
              <Field id="j-district" label="District" required error={errors.district?.message}>
                {(a) => (
                  <select {...a} {...register('district')}>
                    <option value="">Choose…</option>
                    {DISTRICTS.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                )}
              </Field>
              <Field
                id="j-site"
                label="Site address"
                hint="Shown to staff only"
                error={errors.siteAddress?.message}
              >
                {(a) => <input {...a} {...register('siteAddress')} />}
              </Field>
            </div>
          </div>
        </section>

        <section className={ui.panel}>
          <h2>Dates and shifts</h2>
          <div className={ui.form}>
            <Field id="j-days" label="Working days" error={errors.workingDays?.message}>
              {(a) => (
                <select {...a} {...register('workingDays')}>
                  {Object.entries(WORKING_DAYS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            {workingDays === 'CUSTOM' ? (
              <CustomDates
                control={control}
                setValue={setValue}
                error={errors.customDates?.message}
              />
            ) : (
              <div className="g2">
                <Field id="j-start" label="Start date" error={errors.startDate?.message}>
                  {(a) => <input {...a} type="date" {...register('startDate')} />}
                </Field>
                <Field
                  id="j-end"
                  label="End date"
                  hint="Leave empty if ongoing"
                  error={errors.endDate?.message}
                >
                  {(a) => <input {...a} type="date" {...register('endDate')} />}
                </Field>
              </div>
            )}
            <div className="g2">
              <Field id="j-from" label="Shift starts" error={errors.shiftStart?.message}>
                {(a) => <input {...a} type="time" {...register('shiftStart')} />}
              </Field>
              <Field id="j-to" label="Shift ends" error={errors.shiftEnd?.message}>
                {(a) => <input {...a} type="time" {...register('shiftEnd')} />}
              </Field>
            </div>
            <div className="g2">
              <Field id="j-people" label="People per day" error={errors.peoplePerDay?.message}>
                {(a) => (
                  <input
                    {...a}
                    type="number"
                    min={1}
                    inputMode="numeric"
                    {...register('peoplePerDay')}
                  />
                )}
              </Field>
              <Field id="j-closing" label="Applications close" error={errors.closingDate?.message}>
                {(a) => <input {...a} type="date" {...register('closingDate')} />}
              </Field>
            </div>
          </div>
        </section>

        <section className={ui.panel}>
          <h2>Pay and owner</h2>
          <div className={ui.form}>
            <div className="g2">
              <Field id="j-basis" label="Pay basis" error={errors.payBasis?.message}>
                {(a) => (
                  <select {...a} {...register('payBasis')}>
                    {Object.entries(PAY_BASES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field id="j-rate" label="Pay rate (LKR)" required error={errors.payRate?.message}>
                {(a) => (
                  <input
                    {...a}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    {...register('payRate')}
                  />
                )}
              </Field>
            </div>
            {suggested && (
              <button
                className={ui.linkBtn}
                type="button"
                onClick={useDefaults}
                style={{ justifySelf: 'start' }}
              >
                Use the default: {formatLKR(suggested.pay)} {PAY_SUFFIX[payBasis]}, client{' '}
                {formatLKR(suggested.client)}
              </button>
            )}
            <div className="g2">
              <Field
                id="j-client"
                label="Client rate (LKR)"
                hint="What the client pays. Staff only"
                error={errors.clientRate?.message}
              >
                {(a) => (
                  <input
                    {...a}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    {...register('clientRate')}
                  />
                )}
              </Field>
              <Field
                id="j-owner"
                label="Job owner"
                hint="Defaults to you"
                error={errors.ownerId?.message}
              >
                {(a) => (
                  <select {...a} {...register('ownerId')}>
                    <option value="">Me</option>
                    {staff.data?.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <div className="checks">
              <label>
                <input type="checkbox" {...register('isFeatured')} />
                Feature on the home page
              </label>
            </div>
          </div>
        </section>

        {banner && (
          <p className="err" role="alert">
            {banner}
          </p>
        )}
        <div className={ui.formFoot}>
          <button className="btn pri" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : id ? 'Save changes' : 'Save draft'}
          </button>
          <button className="btn" type="button" onClick={() => void showPreview()}>
            Preview
          </button>
          {status === 'OPEN' && (
            <span className={ui.muted}>
              This job is live: changes show on the website straight away.
            </span>
          )}
        </div>
      </form>
      <JobPreview values={preview} companies={companies.data} onClose={() => setPreview(null)} />
    </>
  );
}

function JobPreview({
  values,
  companies,
  onClose,
}: {
  values: JobValues | null;
  companies?: CompanyOption[];
  onClose: () => void;
}) {
  const v = values;
  return (
    <Dialog
      open={v !== null}
      onClose={onClose}
      title="Preview"
      subtitle="How the job looks on the website."
    >
      {v && (
        <div className={ui.form}>
          <JobCard
            job={{
              slug: 'preview',
              title: v.title,
              type: v.type,
              district: v.district,
              duration: jobDuration(v),
              payBasis: v.payBasis,
              payRate: v.payRate,
              startDate: v.startDate,
              endDate: v.endDate,
              workingDays: v.workingDays,
              customDates: v.customDates,
              shiftStart: v.shiftStart,
              shiftEnd: v.shiftEnd,
              closingDate: v.closingDate,
              isFeatured: v.isFeatured,
              publishedAt: null,
              companyLabel: companies?.find((c) => c.id === v.companyId)?.industry ?? null,
              acceptingApplications: true,
            }}
            onApply={() => undefined}
          />
          <div>
            <h4>Description</h4>
            <p className={ui.prose}>{v.description}</p>
          </div>
          {v.requirements && (
            <div>
              <h4>Requirements</h4>
              <p className={ui.prose}>{v.requirements}</p>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
