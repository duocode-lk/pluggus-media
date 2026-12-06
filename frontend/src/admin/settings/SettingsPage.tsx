import { zodResolver } from '@hookform/resolvers/zod';
import { type ReactNode, useState } from 'react';
import { type FieldValues, type UseFormReturn, useForm } from 'react-hook-form';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { useSeo } from '../../lib/seo';
import { SETTING_INPUTS, type SettingKey, type SettingsValues } from '../../shared/admin';
import { formatPhone } from '../../shared/phone';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { Loaded, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';

/** Phones are stored as +94…; show them the way people type them. */
const local = (v: string) => (v ? formatPhone(v) : '');

export function SettingsPage() {
  useSeo({ title: 'Settings' });
  const { can } = useAuth();
  const query = useAdminQuery<SettingsValues>('/settings');
  const edit = can('settings.manage');
  return (
    <>
      <PageHead
        title="Settings"
        sub={
          edit ? 'Changes show on the website straight away.' : 'Only the owner can change these.'
        }
      />
      <Loaded query={query} what="settings">
        {(s) => (
          <div className={ui.grid2}>
            <div>
              <Section
                k="contact"
                title="Contact details"
                edit={edit}
                values={{
                  ...s.contact,
                  phone: local(s.contact.phone),
                  jobsPhone: local(s.contact.jobsPhone),
                  whatsapp: local(s.contact.whatsapp),
                }}
              >
                {({ register, formState: { errors } }) => (
                  <>
                    <div className="g2">
                      <Field
                        id="c-phone"
                        label="Office phone"
                        error={errors.phone?.message as string}
                      >
                        {(a) => <input {...a} type="tel" {...register('phone')} />}
                      </Field>
                      <Field
                        id="c-jobs"
                        label="Job vacancy line"
                        error={errors.jobsPhone?.message as string}
                      >
                        {(a) => <input {...a} type="tel" {...register('jobsPhone')} />}
                      </Field>
                    </div>
                    <div className="g2">
                      <Field
                        id="c-wa"
                        label="WhatsApp number"
                        hint="Every WhatsApp button on the site opens this"
                        error={errors.whatsapp?.message as string}
                      >
                        {(a) => <input {...a} type="tel" {...register('whatsapp')} />}
                      </Field>
                      <Field id="c-email" label="Email" error={errors.email?.message as string}>
                        {(a) => <input {...a} type="email" {...register('email')} />}
                      </Field>
                    </div>
                    <Field
                      id="c-hours"
                      label="Office hours"
                      error={errors.officeHours?.message as string}
                    >
                      {(a) => <input {...a} {...register('officeHours')} />}
                    </Field>
                    <Field id="c-address" label="Address" error={errors.address?.message as string}>
                      {(a) => <input {...a} {...register('address')} />}
                    </Field>
                  </>
                )}
              </Section>
              <Section
                k="privacyNotice"
                title="Privacy notice"
                edit={edit}
                values={s.privacyNotice}
              >
                {({ register, formState: { errors } }) => (
                  <>
                    <Field
                      id="p-updated"
                      label="Last updated"
                      hint="Shown at the top, e.g. “December 2026”"
                      error={errors.updated?.message as string}
                    >
                      {(a) => <input {...a} {...register('updated')} />}
                    </Field>
                    <Field
                      id="p-text"
                      label="Notice"
                      hint="Start a line with “## ” for a heading. Leave a blank line between paragraphs."
                      error={errors.text?.message as string}
                    >
                      {(a) => <textarea {...a} rows={14} {...register('text')} />}
                    </Field>
                  </>
                )}
              </Section>
            </div>
            <div>
              <Section k="social" title="Social links" edit={edit} values={s.social}>
                {({ register, formState: { errors } }) => (
                  <>
                    {(['facebook', 'instagram', 'tiktok', 'linkedin'] as const).map((k) => (
                      <Field
                        key={k}
                        id={`s-${k}`}
                        label={
                          {
                            facebook: 'Facebook',
                            instagram: 'Instagram',
                            tiktok: 'TikTok',
                            linkedin: 'LinkedIn',
                          }[k]
                        }
                        error={errors[k]?.message as string}
                      >
                        {(a) => <input {...a} type="url" placeholder="https://" {...register(k)} />}
                      </Field>
                    ))}
                    <p className={ui.muted}>Leave a link empty to hide that icon.</p>
                  </>
                )}
              </Section>
              <Section k="payDefaults" title="Default pay rates" edit={edit} values={s.payDefaults}>
                {({ register, formState: { errors } }) => (
                  <>
                    <p className={ui.muted}>
                      Filled in on new jobs. Each job can still set its own.
                    </p>
                    <div className="g2">
                      <Field
                        id="r-day"
                        label="Per day (LKR)"
                        error={errors.PER_DAY?.message as string}
                      >
                        {(a) => (
                          <input
                            {...a}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            {...register('PER_DAY')}
                          />
                        )}
                      </Field>
                      <Field
                        id="r-hour"
                        label="Per hour (LKR)"
                        error={errors.PER_HOUR?.message as string}
                      >
                        {(a) => (
                          <input
                            {...a}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            {...register('PER_HOUR')}
                          />
                        )}
                      </Field>
                    </div>
                    <div className="g2">
                      <Field
                        id="r-month"
                        label="Per month (LKR)"
                        error={errors.PER_MONTH?.message as string}
                      >
                        {(a) => (
                          <input
                            {...a}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            {...register('PER_MONTH')}
                          />
                        )}
                      </Field>
                      <Field
                        id="r-markup"
                        label="Client markup (%)"
                        hint="Client rate = pay rate + this"
                        error={errors.clientMarkupPercent?.message as string}
                      >
                        {(a) => (
                          <input
                            {...a}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            {...register('clientMarkupPercent')}
                          />
                        )}
                      </Field>
                    </div>
                  </>
                )}
              </Section>
              <Section k="facebookPage" title="Facebook Page" edit={edit} values={s.facebookPage}>
                {({ register, formState: { errors } }) => (
                  <>
                    <p className={ui.muted}>
                      Posting is switched off in this demo: “Post to Facebook” only saves the text.
                      These details are kept for when it is switched on.
                    </p>
                    <Field id="f-name" label="Page name" error={errors.pageName?.message as string}>
                      {(a) => <input {...a} {...register('pageName')} />}
                    </Field>
                    <Field id="f-id" label="Page ID" error={errors.pageId?.message as string}>
                      {(a) => <input {...a} inputMode="numeric" {...register('pageId')} />}
                    </Field>
                  </>
                )}
              </Section>
            </div>
          </div>
        )}
      </Loaded>
    </>
  );
}

/** One setting: its own form and Save button, read-only without settings.manage. */
function Section<K extends SettingKey>({
  k,
  title,
  edit,
  values,
  children,
}: {
  k: K;
  title: string;
  edit: boolean;
  values: FieldValues;
  children: (form: UseFormReturn<FieldValues>) => ReactNode;
}) {
  const [banner, setBanner] = useState<string | null>(null);
  const form = useForm<FieldValues>({
    resolver: zodResolver(SETTING_INPUTS[k]) as never,
    defaultValues: values,
  });
  const save = useAdminMutation(
    (v: FieldValues) => send(`/settings/${k}`, 'PUT', v),
    `${title} saved`,
  );
  const onSubmit = form.handleSubmit(async (v) => {
    setBanner(null);
    try {
      await save.mutateAsync(v);
      form.reset(form.getValues());
    } catch (err) {
      setBanner(handleSubmitError(err, form.setError));
    }
  });
  return (
    <section className={ui.panel} aria-labelledby={`set-${k}`}>
      <h2 id={`set-${k}`}>{title}</h2>
      <form onSubmit={onSubmit} noValidate className={ui.form}>
        <fieldset
          disabled={!edit}
          style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 14 }}
        >
          {children(form)}
        </fieldset>
        {banner && (
          <p className="err" role="alert">
            {banner}
          </p>
        )}
        {edit && (
          <div className={ui.formFoot}>
            <button
              className="btn pri"
              type="submit"
              disabled={form.formState.isSubmitting || !form.formState.isDirty}
            >
              {form.formState.isSubmitting ? 'Saving…' : 'Save'}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
