import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import type { z } from 'zod';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../forms/fields';
import { handleSubmitError } from '../../forms/submit';
import { formatLKR, longDate } from '../../lib/format';
import { PAY_STATUSES, payPaidInput } from '../../shared/admin';
import { PAY_SUFFIX } from '../../shared/constants';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { DownloadButton } from '../ui/Download';
import { Badge, ConfirmButton, Facts, Loaded } from '../ui/parts';
import { PAY_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import type { JobPay, PayRow } from './types';

const n2 = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40);

/** What each worker on the job is owed, approval and payment, and what to bill the client. */
export function PayTab({ jobId }: { jobId: string }) {
  const query = useAdminQuery<JobPay>(`/jobs/${jobId}/pay`);
  return (
    <Loaded query={query} what="pay">
      {(p) => <PayView p={p} />}
    </Loaded>
  );
}

function PayView({ p }: { p: JobPay }) {
  const [paying, setPaying] = useState<PayRow | null>(null);
  const approve = useAdminMutation(
    (id: string) => send(`/pay-lines/${id}/approve`, 'POST'),
    'Pay approved',
  );
  const approveAll = useAdminMutation(
    () => send<{ approved: number; skipped: number }>(`/jobs/${p.job.id}/pay/approve`, 'POST'),
    (r) =>
      `${r.approved} approved${r.skipped ? `, ${r.skipped} still waiting for attendance` : ''}`,
  );
  const ready = p.rows.filter((r) => r.line?.status === 'PENDING' && r.waiting === 0).length;
  const anyPending = p.rows.some((r) => r.line?.status === 'PENDING');
  const { totals: t } = p;
  const margin = t.billable === null ? null : t.billable - t.pay;

  return (
    <>
      <div className={ui.grid2}>
        <section className={ui.panel}>
          <h2>Workers’ pay</h2>
          <Facts
            items={[
              ['Rate', `${formatLKR(p.job.payRate)} ${PAY_SUFFIX[p.job.payBasis]}`],
              ['Total earned', formatLKR(t.pay)],
              ['Waiting for approval', formatLKR(t.pending)],
              ['Approved, not paid', formatLKR(t.approved)],
              ['Paid', formatLKR(t.paid)],
            ]}
          />
        </section>
        <section className={ui.panel}>
          <h2>Client billing</h2>
          {t.billable === null ? (
            <p className={ui.muted}>
              This job has no client rate, so nothing is billed. Add one by editing the job.
            </p>
          ) : (
            <Facts
              items={[
                ['Client', p.job.client ?? 'No client'],
                [
                  'Client rate',
                  `${formatLKR(p.job.clientRate ?? 0)} ${PAY_SUFFIX[p.job.payBasis]}`,
                ],
                ['Billable days', n2(t.billableDays)],
                ['Billable hours', n2(t.billableHours)],
                ['Billable total', formatLKR(t.billable)],
                ['Margin after pay', margin === null ? null : formatLKR(margin)],
              ]}
            />
          )}
        </section>
      </div>

      {t.waiting > 0 && (
        <p className={ui.notice} role="status">
          {t.waiting} attendance mark{t.waiting === 1 ? '' : 's'} still need approving, so the
          figures leave them out.{' '}
          <Link to={`/admin/jobs/${p.job.id}?tab=attendance`}>Open attendance</Link>
        </p>
      )}

      <div className={ui.toolbar}>
        {anyPending && (
          <ConfirmButton
            className="btn pri"
            label={`Approve ready pay (${ready})`}
            title="Approve pay?"
            disabled={ready === 0}
            message={
              <p>
                {ready} worker{ready === 1 ? '’s' : 's’'} pay will be approved for payment. People
                with marks still waiting are left for later.
              </p>
            }
            onConfirm={() => approveAll.mutateAsync(undefined)}
          />
        )}
        <DownloadButton
          path={`/jobs/${p.job.id}/pay.csv`}
          filename={`pay-${slug(p.job.title)}.csv`}
        />
      </div>

      {p.rows.length === 0 ? (
        <p className="empty">Nobody has attendance on this job yet.</p>
      ) : (
        <table className={ui.table}>
          <thead>
            <tr>
              <th>Worker</th>
              <th className={ui.num}>Days</th>
              <th className={ui.num}>Hours</th>
              <th className={ui.num}>Pay</th>
              {t.billable !== null && <th className={ui.num}>Bill</th>}
              <th>Status</th>
              <th>
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r) => (
              <tr key={r.assignmentId}>
                <td data-label="">
                  <Link to={`/admin/candidates/${r.candidate.id}`}>{r.candidate.name}</Link>
                  <div className={ui.muted}>
                    {formatLKR(r.rate)} {PAY_SUFFIX[p.job.payBasis]}
                  </div>
                </td>
                <td data-label="Days" className={ui.num}>
                  {n2(r.days)}
                </td>
                <td data-label="Hours" className={ui.num}>
                  {n2(r.hours)}
                </td>
                <td data-label="Pay" className={ui.num}>
                  {formatLKR(r.amount)}
                </td>
                {t.billable !== null && (
                  <td data-label="Bill" className={ui.num}>
                    {formatLKR(r.billing?.amount ?? 0)}
                  </td>
                )}
                <td data-label="Status">
                  {r.line ? (
                    <Badge status={r.line.status} labels={PAY_STATUSES} tones={PAY_TONE} />
                  ) : (
                    <span className={ui.muted}>Nothing approved yet</span>
                  )}
                  {r.line?.status === 'PAID' && (
                    <div className={ui.muted}>
                      {r.line.paidAt && longDate(r.line.paidAt.slice(0, 10))} · {r.line.reference}
                    </div>
                  )}
                  {r.line?.status === 'APPROVED' && r.line.approvedBy && (
                    <div className={ui.muted}>by {r.line.approvedBy}</div>
                  )}
                  {r.waiting > 0 && (
                    <div className={ui.muted}>
                      {r.waiting} mark{r.waiting === 1 ? '' : 's'} to approve
                    </div>
                  )}
                </td>
                <td data-label="" className={ui.num}>
                  {r.line?.status === 'PENDING' && (
                    <button
                      className={`btn ${ui.small}`}
                      type="button"
                      disabled={r.waiting > 0 || approve.isPending}
                      title={r.waiting > 0 ? 'Approve their attendance first' : undefined}
                      onClick={() => r.line && approve.mutate(r.line.id)}
                    >
                      Approve
                    </button>
                  )}
                  {r.line?.status === 'APPROVED' && (
                    <button
                      className={`btn ${ui.small}`}
                      type="button"
                      onClick={() => setPaying(r)}
                    >
                      Mark paid
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {paying && <PaidDialog row={paying} onClose={() => setPaying(null)} />}
    </>
  );
}

function PaidDialog({ row, onClose }: { row: PayRow; onClose: () => void }) {
  const [banner, setBanner] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState } = useForm<
    z.input<typeof payPaidInput>,
    unknown,
    z.output<typeof payPaidInput>
  >({ resolver: zodResolver(payPaidInput), defaultValues: { reference: '' } });
  const paid = useAdminMutation(
    (v: z.output<typeof payPaidInput>) => send(`/pay-lines/${row.line?.id ?? ''}/paid`, 'POST', v),
    `${row.candidate.name} marked paid`,
  );
  const onSubmit = handleSubmit(async (v) => {
    setBanner(null);
    try {
      await paid.mutateAsync(v);
      onClose();
    } catch (err) {
      setBanner(handleSubmitError(err, setError));
    }
  });
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Pay ${row.candidate.name}`}
      subtitle={`${formatLKR(row.amount)} for ${n2(row.days)} day${row.days === 1 ? '' : 's'}`}
    >
      <form onSubmit={onSubmit} noValidate className={ui.form}>
        <Field
          id="paid-ref"
          label="Payment reference"
          hint="Bank transfer number, or “Cash” with the receipt number"
          error={formState.errors.reference?.message}
        >
          {(a) => <input {...a} autoComplete="off" {...register('reference')} />}
        </Field>
        {banner && (
          <p className="err" role="alert">
            {banner}
          </p>
        )}
        <div className={ui.dialogActions}>
          <button className="btn pri" type="submit" disabled={formState.isSubmitting}>
            {formState.isSubmitting ? 'Saving…' : 'Mark paid'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
