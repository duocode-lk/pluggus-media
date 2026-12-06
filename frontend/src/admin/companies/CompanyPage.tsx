import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { dateRange, formatLKR, formatPhone, shortDate } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { COMPANY_KINDS, JOB_STATUSES, REQUEST_STATUSES } from '../../shared/admin';
import { JOB_TYPES, SERVICE_NEEDS } from '../../shared/constants';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { Badge, ConfirmButton, Facts, Loaded, PageHead } from '../ui/parts';
import { JOB_TONE, REQUEST_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import { CompanyDialog, ContactDialog } from './CompanyForms';
import type { CompanyDetail, Contact } from './types';

export function CompanyPage() {
  const { id = '' } = useParams();
  const query = useAdminQuery<CompanyDetail>(`/companies/${id}`);
  useSeo({ title: query.data?.company.name ?? 'Company' });
  return (
    <Loaded query={query} what="company">
      {(d) => <CompanyView detail={d} />}
    </Loaded>
  );
}

function CompanyView({ detail }: { detail: CompanyDetail }) {
  const { company: c, contacts, jobs, requests, totals } = detail;
  const { can } = useAuth();
  const manage = can('companies.manage');
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [contact, setContact] = useState<Contact | 'new' | null>(null);
  const remove = useAdminMutation(
    () => send(`/companies/${c.id}`, 'DELETE'),
    'Company removed',
    `/companies/${c.id}`,
  );
  const removeContact = useAdminMutation(
    (id: string) => send(`/companies/${c.id}/contacts/${id}`, 'DELETE'),
    'Contact removed',
  );

  return (
    <>
      <PageHead
        title={c.name}
        back={{ to: '/admin/companies', label: 'Companies' }}
        sub={[COMPANY_KINDS[c.kind], c.industry, c.district].filter(Boolean).join(' · ')}
      >
        {can('jobs.manage') && (
          <Link className="btn" to={`/admin/jobs/new?companyId=${c.id}`}>
            New job
          </Link>
        )}
        {manage && (
          <button className="btn" type="button" onClick={() => setEditing(true)}>
            Edit
          </button>
        )}
      </PageHead>
      <div className={ui.grid2}>
        <div>
          <section className={ui.panel}>
            <h2>Details</h2>
            <Facts
              items={[
                ['Address', c.address],
                ['Jobs', totals.jobs],
                ['People placed', totals.placed],
                ['Staff pay so far', formatLKR(totals.staffPay)],
                [
                  'Billing notes',
                  c.billingNotes && <span className={ui.prose}>{c.billingNotes}</span>,
                ],
              ]}
            />
          </section>
          <section className={ui.panel}>
            <h2>Jobs</h2>
            {jobs.length === 0 ? (
              <p className={ui.muted}>No jobs yet.</p>
            ) : (
              <ul className={ui.list}>
                {jobs.map((j) => (
                  <li key={j.id}>
                    <span>
                      <Link to={`/admin/jobs/${j.id}`}>{j.title}</Link>
                      <div className={ui.muted}>
                        {JOB_TYPES[j.type]}
                        {j.startDate && ` · ${dateRange(j.startDate, j.endDate)}`}
                      </div>
                    </span>
                    <Badge status={j.status} labels={JOB_STATUSES} tones={JOB_TONE} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div>
          <section className={ui.panel}>
            <div className={ui.panelHead}>
              <h2>Contacts</h2>
              {manage && (
                <button
                  className={`btn ${ui.small}`}
                  type="button"
                  onClick={() => setContact('new')}
                >
                  Add
                </button>
              )}
            </div>
            {contacts.length === 0 ? (
              <p className={ui.muted}>No contacts yet.</p>
            ) : (
              <ul className={ui.list}>
                {contacts.map((p) => (
                  <li key={p.id}>
                    <span>
                      <b>{p.name}</b>
                      {p.role && <span className={ui.muted}> · {p.role}</span>}
                      <div className={ui.muted}>
                        <a href={`tel:${p.phone}`}>{formatPhone(p.phone)}</a> ·{' '}
                        <a href={`mailto:${p.email}`}>{p.email}</a>
                      </div>
                    </span>
                    {manage && (
                      <span className={ui.inline}>
                        <button className={ui.linkBtn} type="button" onClick={() => setContact(p)}>
                          Edit
                        </button>
                        <ConfirmButton
                          className={ui.linkBtn}
                          label="Remove"
                          title={`Remove ${p.name}?`}
                          danger
                          message={<p>They are removed from this company&apos;s contacts.</p>}
                          onConfirm={() => removeContact.mutateAsync(p.id)}
                        />
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={ui.panel}>
            <h2>Requests</h2>
            {requests.length === 0 ? (
              <p className={ui.muted}>None.</p>
            ) : (
              <ul className={ui.list}>
                {requests.map((r) => (
                  <li key={r.id}>
                    <span>
                      <Link to={`/admin/requests?open=${r.id}`}>{SERVICE_NEEDS[r.need]}</Link>
                      <div className={ui.muted}>{shortDate(r.createdAt.slice(0, 10))}</div>
                    </span>
                    <Badge status={r.status} labels={REQUEST_STATUSES} tones={REQUEST_TONE} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {manage && (
            <section className={ui.panel}>
              <ConfirmButton
                label="Remove company"
                title={`Remove ${c.name}?`}
                danger
                message={<p>It is hidden from lists. Past jobs and pay keep their link to it.</p>}
                onConfirm={() =>
                  remove.mutateAsync(undefined).then(() => navigate('/admin/companies'))
                }
              />
            </section>
          )}
        </div>
      </div>
      <CompanyDialog company={c} open={editing} onClose={() => setEditing(false)} />
      <ContactDialog
        key={contact === 'new' ? 'new' : (contact?.id ?? 'none')}
        companyId={c.id}
        contact={contact === 'new' || contact === null ? undefined : contact}
        open={contact !== null}
        onClose={() => setContact(null)}
      />
    </>
  );
}
