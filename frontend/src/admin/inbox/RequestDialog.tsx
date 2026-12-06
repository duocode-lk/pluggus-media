import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { dateRange, formatPhone, longDate } from '../../lib/format';
import { REQUEST_STATUSES, type RequestStatus } from '../../shared/admin';
import { SERVICE_NEEDS } from '../../shared/constants';
import { waLink } from '../../lib/whatsapp';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery, useStaffOptions } from '../ui/api';
import { Facts, Loaded } from '../ui/parts';
import ui from '../ui/ui.module.css';
import type { ServiceRequest } from './types';

/** One request: details, who handles it, status, notes, and "create job". */
export function RequestDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const query = useAdminQuery<ServiceRequest>(`/requests/${id}`, Boolean(id));
  return (
    <Dialog open={Boolean(id)} onClose={onClose} title={query.data?.companyName ?? 'Request'}>
      <Loaded query={query} what="request">
        {(r) => <RequestBody key={r.id} request={r} />}
      </Loaded>
    </Dialog>
  );
}

function RequestBody({ request: r }: { request: ServiceRequest }) {
  const { can } = useAuth();
  const navigate = useNavigate();
  const manage = can('requests.manage');
  const staff = useStaffOptions();
  const [notes, setNotes] = useState(r.staffNotes ?? '');
  const update = useAdminMutation(
    (v: { status?: RequestStatus; assignedToId?: string | null; staffNotes?: string | null }) =>
      send(`/requests/${r.id}`, 'PATCH', v),
    'Request updated',
  );
  const convert = useAdminMutation(
    () => send<{ jobId: string }>(`/requests/${r.id}/convert`, 'POST'),
    'Draft job created',
  );
  const canConvert = manage && can('jobs.manage') && !r.job && r.need !== 'ADVERTISING';

  return (
    <div className={ui.form}>
      <Facts
        items={[
          ['Need', SERVICE_NEEDS[r.need]],
          ['Contact', r.contactName],
          [
            'Phone',
            <>
              <a href={`tel:${r.phone}`}>{formatPhone(r.phone)}</a> ·{' '}
              <a
                className="wa"
                href={waLink(
                  r.phone,
                  `Hi ${r.contactName}, this is Pluggus Media about your request.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
              >
                WhatsApp
              </a>
            </>,
          ],
          ['Email', <a href={`mailto:${r.email}`}>{r.email}</a>],
          ['District', r.district],
          ['Role', r.roleTitle],
          ['People', r.positions],
          ['Dates', r.startDate ? dateRange(r.startDate, r.endDate) : null],
          ['Budget', r.budgetRange],
          ['Received', longDate(r.createdAt.slice(0, 10))],
          [
            'Company record',
            r.company && <Link to={`/admin/companies/${r.company.id}`}>{r.company.name}</Link>,
          ],
        ]}
      />
      {r.detail && <p className={ui.prose}>{r.detail}</p>}
      {r.job && (
        <p className="ok">
          Job created: <Link to={`/admin/jobs/${r.job.id}`}>{r.job.title}</Link>
        </p>
      )}
      {manage ? (
        <>
          <div className="g2">
            <label className={ui.filter}>
              <span>Status</span>
              <select
                value={r.status}
                onChange={(e) => update.mutate({ status: e.target.value as RequestStatus })}
              >
                {Object.entries(REQUEST_STATUSES).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label className={ui.filter}>
              <span>Handled by</span>
              <select
                value={r.assignedTo?.id ?? ''}
                onChange={(e) => update.mutate({ assignedToId: e.target.value || null })}
              >
                <option value="">Nobody</option>
                {staff.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <form
            className={ui.form}
            onSubmit={(e) => {
              e.preventDefault();
              update.mutate({ staffNotes: notes.trim() || null });
            }}
          >
            <label htmlFor="req-notes" style={{ margin: 0 }}>
              Team notes
            </label>
            <textarea
              id="req-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
            <div className={ui.dialogActions}>
              <button
                className="btn"
                type="submit"
                disabled={update.isPending || notes === (r.staffNotes ?? '')}
              >
                Save notes
              </button>
              {canConvert && (
                <button
                  className="btn pri"
                  type="button"
                  disabled={convert.isPending}
                  onClick={() =>
                    convert.mutate(undefined, {
                      onSuccess: (res) => void navigate(`/admin/jobs/${res.jobId}/edit`),
                    })
                  }
                >
                  Create draft job
                </button>
              )}
            </div>
          </form>
        </>
      ) : (
        r.staffNotes && <p className={ui.prose}>{r.staffNotes}</p>
      )}
    </div>
  );
}
