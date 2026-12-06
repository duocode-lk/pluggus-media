import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import {
  COMPANY_KINDS,
  type CompanyInput,
  type ContactInput,
  companyInput,
  contactInput,
} from '../../shared/admin';
import { DISTRICTS } from '../../shared/constants';
import { send, useAdminMutation } from '../ui/api';
import ui from '../ui/ui.module.css';
import type { Company, Contact } from './types';

/** Add or edit a company, in a dialog. */
export function CompanyDialog({
  company,
  open,
  onClose,
  onSaved,
}: {
  company?: Company;
  open: boolean;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={company ? 'Edit company' : 'Add company'}>
      <CompanyForm
        company={company}
        onDone={(id) => {
          onClose();
          onSaved?.(id);
        }}
      />
    </Dialog>
  );
}

function CompanyForm({ company, onDone }: { company?: Company; onDone: (id: string) => void }) {
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<
    CompanyInput,
    unknown,
    z.output<typeof companyInput>
  >({
    resolver: zodResolver(companyInput),
    defaultValues: {
      name: company?.name ?? '',
      kind: company?.kind ?? 'CLIENT',
      industry: company?.industry ?? '',
      address: company?.address ?? '',
      district: (company?.district ?? '') as CompanyInput['district'],
      billingNotes: company?.billingNotes ?? '',
    },
  });
  const { errors, isSubmitting } = formState;
  const save = useAdminMutation(
    (v: z.output<typeof companyInput>) =>
      company
        ? send<{ id: string }>(`/companies/${company.id}`, 'PUT', v)
        : send<{ id: string }>('/companies', 'POST', v),
    company ? 'Company saved' : 'Company added',
  );
  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      onDone((await save.mutateAsync(v)).id);
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className={ui.form}>
      <Field id="co-name" label="Company name" required error={errors.name?.message}>
        {(a) => <input {...a} {...register('name')} />}
      </Field>
      <div className="g2">
        <Field id="co-kind" label="Relationship" error={errors.kind?.message}>
          {(a) => (
            <select {...a} {...register('kind')}>
              {Object.entries(COMPANY_KINDS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field
          id="co-industry"
          label="Industry"
          hint="Shown on public job ads instead of the name"
          error={errors.industry?.message}
        >
          {(a) => <input {...a} {...register('industry')} />}
        </Field>
      </div>
      <div className="g2">
        <Field id="co-district" label="District" error={errors.district?.message}>
          {(a) => (
            <select {...a} {...register('district')}>
              <option value="">Not set</option>
              {DISTRICTS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          )}
        </Field>
        <Field id="co-address" label="Address" error={errors.address?.message}>
          {(a) => <input {...a} {...register('address')} />}
        </Field>
      </div>
      <Field id="co-billing" label="Billing notes" error={errors.billingNotes?.message}>
        {(a) => <textarea {...a} rows={3} {...register('billingNotes')} />}
      </Field>
      {banner && (
        <p className="err" role="alert">
          {banner}
        </p>
      )}
      <div className={ui.dialogActions}>
        <button className="btn pri" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}

/** Add or edit a contact person, in a dialog. */
export function ContactDialog({
  companyId,
  contact,
  open,
  onClose,
}: {
  companyId: string;
  contact?: Contact;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={contact ? 'Edit contact' : 'Add contact'}>
      <ContactForm companyId={companyId} contact={contact} onDone={onClose} />
    </Dialog>
  );
}

function ContactForm({
  companyId,
  contact,
  onDone,
}: {
  companyId: string;
  contact?: Contact;
  onDone: () => void;
}) {
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<
    ContactInput,
    unknown,
    z.output<typeof contactInput>
  >({
    resolver: zodResolver(contactInput),
    defaultValues: {
      name: contact?.name ?? '',
      role: contact?.role ?? '',
      phone: contact?.phone ?? '',
      email: contact?.email ?? '',
    },
  });
  const { errors, isSubmitting } = formState;
  const base = `/companies/${companyId}/contacts`;
  const save = useAdminMutation(
    (v: z.output<typeof contactInput>) =>
      contact ? send(`${base}/${contact.id}`, 'PUT', v) : send(base, 'POST', v),
    contact ? 'Contact saved' : 'Contact added',
  );
  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      await save.mutateAsync(v);
      onDone();
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });
  return (
    <form onSubmit={onSubmit} noValidate className={ui.form}>
      <div className="g2">
        <Field id="ct-name" label="Name" required error={errors.name?.message}>
          {(a) => <input {...a} {...register('name')} />}
        </Field>
        <Field id="ct-role" label="Role" error={errors.role?.message}>
          {(a) => <input {...a} {...register('role')} />}
        </Field>
      </div>
      <div className="g2">
        <Field id="ct-phone" label="Phone" required error={errors.phone?.message}>
          {(a) => <input {...a} type="tel" {...register('phone')} />}
        </Field>
        <Field id="ct-email" label="Email" required error={errors.email?.message}>
          {(a) => <input {...a} type="email" {...register('email')} />}
        </Field>
      </div>
      {banner && (
        <p className="err" role="alert">
          {banner}
        </p>
      )}
      <div className={ui.dialogActions}>
        <button className="btn pri" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
