import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { apiFetch } from '../../lib/api';
import { formatLKR, formatPhone, longDate, shortDate, timeRange } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import {
  APPLICATION_STATUSES,
  ASSIGNMENT_STATUSES,
  ATTENDANCE_STATUSES,
  CANDIDATE_STATUSES,
  PAY_STATUSES,
  SOURCES,
} from '../../shared/admin';
import { AVAILABILITY, GENDERS, INTERESTS, LANGUAGES } from '../../shared/constants';
import { useAuth } from '../useAuth';
import { send, useAdminMutation, useAdminQuery } from '../ui/api';
import { openCandidateFile } from '../ui/files';
import { Badge, ConfirmButton, Facts, Loaded, PageHead } from '../ui/parts';
import { useToast } from '../ui/toastContext';
import {
  APPLICATION_TONE,
  ASSIGNMENT_TONE,
  ATTENDANCE_TONE,
  CANDIDATE_TONE,
  PAY_TONE,
} from '../ui/tones';
import ui from '../ui/ui.module.css';
import { MergeButton } from './MergeButton';
import styles from './Candidates.module.css';
import { stars } from './stars';
import type { CandidateDetail } from './types';

const list = <K extends string>(keys: K[], labels: Record<K, string>) =>
  keys.map((k) => labels[k]).join(', ');

export function CandidatePage() {
  const { id = '' } = useParams();
  const query = useAdminQuery<CandidateDetail>(`/candidates/${id}`);
  useSeo({ title: query.data?.candidate.name ?? 'Candidate' });
  return (
    <Loaded query={query} what="candidate">
      {(d) => <Profile detail={d} />}
    </Loaded>
  );
}

function Profile({ detail }: { detail: CandidateDetail }) {
  const c = detail.candidate;
  const { can } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [photo, setPhoto] = useState<string | null>(null);
  const editable = can('candidates.edit') && !c.deletedAt;
  const anonymise = useAdminMutation(
    () => send(`/candidates/${c.id}/anonymise`, 'POST', { confirm: true }),
    'Personal data deleted',
  );

  const exportData = async () => {
    try {
      const data = await apiFetch<unknown>(`/admin/candidates/${c.id}/export`);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      const a = Object.assign(document.createElement('a'), {
        href: url,
        download: `candidate-${c.id}.json`,
      });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };
  const showPhoto = async () => {
    try {
      const { url } = await apiFetch<{ url: string }>(`/admin/candidates/${c.id}/files/photo`);
      setPhoto(url);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  };

  return (
    <>
      <PageHead
        title={c.name}
        back={{ to: '/admin/candidates', label: 'Candidates' }}
        sub={
          <>
            <Badge status={c.status} labels={CANDIDATE_STATUSES} tones={CANDIDATE_TONE} />{' '}
            {[c.isPromoter && 'Promoter', c.isJobSeeker && 'Job seeker']
              .filter(Boolean)
              .join(' and ')}
            {c.age !== null && ` · ${c.age} years`} · {c.district}
          </>
        }
      >
        {editable && (
          <Link className="btn" to={`/admin/candidates/${c.id}/edit`}>
            Edit
          </Link>
        )}
      </PageHead>

      {detail.mergedInto && (
        <p className="err" role="status" style={{ marginBottom: 16 }}>
          This record was merged into{' '}
          <Link to={`/admin/candidates/${detail.mergedInto.id}`}>{detail.mergedInto.name}</Link>.
        </p>
      )}
      {c.anonymisedAt && (
        <p className="err" role="status" style={{ marginBottom: 16 }}>
          Personal data was deleted on {longDate(c.anonymisedAt.slice(0, 10))} at the person&apos;s
          request.
        </p>
      )}

      <div className={ui.grid2}>
        <div>
          <section className={ui.panel}>
            <h2>Details</h2>
            <Facts
              items={[
                [
                  'Phone',
                  c.phone.startsWith('+') ? (
                    <a href={`tel:${c.phone}`}>{formatPhone(c.phone)}</a>
                  ) : (
                    '—'
                  ),
                ],
                ['Email', c.email],
                ['Date of birth', c.dateOfBirth ? longDate(c.dateOfBirth) : null],
                ['Gender', c.gender ? GENDERS[c.gender] : null],
                ['Address', c.address],
                ['NIC (last 4)', c.nicLast4],
                ['Height', c.heightCm ? `${c.heightCm} cm` : null],
                ['Languages', list(c.languages, LANGUAGES)],
                ['Available', list(c.availability, AVAILABILITY)],
                ['Interested in', list(c.interests, INTERESTS)],
                ['Source', SOURCES[c.source]],
                ['WhatsApp messages', c.whatsappOptIn ? 'Yes' : 'No'],
                ['Rating', stars(c.rating)],
                ['Status reason', c.statusReason],
                ['Consent given', longDate(c.consentAt.slice(0, 10))],
              ]}
            />
            {c.experience && (
              <>
                <h2 style={{ marginTop: 16 }}>Experience</h2>
                <p className={ui.prose}>{c.experience}</p>
              </>
            )}
          </section>

          <Notes candidateId={c.id} notes={detail.notes} canAdd={editable} />

          <section className={ui.panel}>
            <h2>Shifts worked</h2>
            {detail.attendance.length === 0 ? (
              <p className={ui.muted}>No attendance recorded yet.</p>
            ) : (
              <table className={ui.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Job</th>
                    <th>Shift</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.attendance.map((a) => (
                    <tr key={a.id}>
                      <td data-label="">{shortDate(a.date)}</td>
                      <td data-label="Job">
                        <Link to={`/admin/jobs/${a.job.id}`}>{a.job.title}</Link>
                      </td>
                      <td data-label="Shift">{timeRange(a.start, a.end)}</td>
                      <td data-label="Attendance">
                        <Badge
                          status={a.status}
                          labels={ATTENDANCE_STATUSES}
                          tones={ATTENDANCE_TONE}
                        />
                        {a.note && <div className={ui.muted}>{a.note}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>

        <div>
          <section className={ui.panel}>
            <div className={styles.numbers}>
              <div>
                <span>Reliability</span>
                <b>
                  {detail.reliability.percent === null ? '—' : `${detail.reliability.percent}%`}
                </b>
                <small>
                  {detail.reliability.marked} shift{detail.reliability.marked === 1 ? '' : 's'}{' '}
                  marked
                </small>
              </div>
              <div>
                <span>Earned</span>
                <b>{formatLKR(detail.earnings.total)}</b>
                <small>{formatLKR(detail.earnings.paid)} paid</small>
              </div>
            </div>
          </section>

          <section className={ui.panel}>
            <h2>Files</h2>
            {!c.hasCv && !c.hasPhoto ? (
              <p className={ui.muted}>No CV or photo uploaded.</p>
            ) : !can('files.download') ? (
              <p className={ui.muted}>You don&apos;t have access to candidate files.</p>
            ) : (
              <div className={ui.actions}>
                {c.hasCv && (
                  <button
                    className="btn"
                    type="button"
                    onClick={() =>
                      openCandidateFile(c.id, 'cv').catch((e: Error) => toast(e.message, 'error'))
                    }
                  >
                    Open CV
                  </button>
                )}
                {c.hasPhoto && !photo && (
                  <button className="btn" type="button" onClick={() => void showPhoto()}>
                    Show photo
                  </button>
                )}
              </div>
            )}
            {photo && <img className={styles.photo} src={photo} alt={`Photo of ${c.name}`} />}
            <p className={ui.muted} style={{ marginTop: 10 }}>
              Links work for one minute and every view is logged.
            </p>
          </section>

          <section className={ui.panel}>
            <h2>Applications</h2>
            {detail.applications.length === 0 ? (
              <p className={ui.muted}>None.</p>
            ) : (
              <ul className={ui.list}>
                {detail.applications.map((a) => (
                  <li key={a.id}>
                    <span>
                      <Link to={`/admin/jobs/${a.job.id}`}>{a.job.title}</Link>
                      <div className={ui.muted}>{shortDate(a.createdAt.slice(0, 10))}</div>
                    </span>
                    <Badge
                      status={a.status}
                      labels={APPLICATION_STATUSES}
                      tones={APPLICATION_TONE}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={ui.panel}>
            <h2>Assignments</h2>
            {detail.assignments.length === 0 ? (
              <p className={ui.muted}>None.</p>
            ) : (
              <ul className={ui.list}>
                {detail.assignments.map((a) => (
                  <li key={a.id}>
                    <span>
                      <Link to={`/admin/jobs/${a.job.id}`}>{a.job.title}</Link>
                      <div className={ui.muted}>
                        {a.job.client ?? 'Pluggus Media'} ·{' '}
                        {a.allDays ? 'all days' : `${a.days} days`}
                        {a.pay && ` · ${formatLKR(a.pay.amount)}`}
                      </div>
                    </span>
                    <span className={ui.inline}>
                      <Badge
                        status={a.status}
                        labels={ASSIGNMENT_STATUSES}
                        tones={ASSIGNMENT_TONE}
                      />
                      {a.pay && (
                        <Badge status={a.pay.status} labels={PAY_STATUSES} tones={PAY_TONE} />
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {detail.mergedFrom.length > 0 && (
            <section className={ui.panel}>
              <h2>Merged records</h2>
              <ul className={ui.list}>
                {detail.mergedFrom.map((m) => (
                  <li key={m.id}>
                    <Link to={`/admin/candidates/${m.id}`}>{m.name}</Link>
                    <span className={ui.muted}>
                      {m.phone.startsWith('+') ? formatPhone(m.phone) : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!c.deletedAt && (
            <section className={ui.panel}>
              <h2>Records and privacy</h2>
              <div className={ui.actions}>
                {editable && <MergeButton keep={c} />}
                <button className="btn" type="button" onClick={() => void exportData()}>
                  Export their data
                </button>
                {editable && (
                  <ConfirmButton
                    label="Delete their data"
                    title={`Delete ${c.name}'s personal data?`}
                    danger
                    confirmLabel="Delete for good"
                    message={
                      <>
                        <p>
                          Use this when the person asks us to delete their data. Their name, contact
                          details, notes, CV and photo are erased. This can&apos;t be undone.
                        </p>
                        <p className={ui.muted}>
                          Shift and pay records stay, without their name, so the accounts still add
                          up.
                        </p>
                      </>
                    }
                    onConfirm={() =>
                      anonymise.mutateAsync(undefined).then(() => navigate('/admin/candidates'))
                    }
                  />
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function Notes({
  candidateId,
  notes,
  canAdd,
}: {
  candidateId: string;
  notes: CandidateDetail['notes'];
  canAdd: boolean;
}) {
  const [body, setBody] = useState('');
  const add = useAdminMutation(
    (text: string) => send(`/candidates/${candidateId}/notes`, 'POST', { body: text }),
    'Note added',
  );
  return (
    <section className={ui.panel}>
      <h2>Notes</h2>
      {canAdd && (
        <form
          className={ui.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) add.mutate(body.trim(), { onSuccess: () => setBody('') });
          }}
        >
          <label className="visually-hidden" htmlFor="note-body">
            New note
          </label>
          <textarea
            id="note-body"
            rows={2}
            placeholder="Add a note for the team"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            style={{ minHeight: 72 }}
          />
          <button
            className={`btn ${ui.small}`}
            type="submit"
            disabled={!body.trim() || add.isPending}
            style={{ justifySelf: 'start' }}
          >
            Add note
          </button>
        </form>
      )}
      {notes.length === 0 ? (
        <p className={ui.muted} style={{ marginTop: 12 }}>
          No notes yet.
        </p>
      ) : (
        <ul className={ui.list} style={{ marginTop: 12 }}>
          {notes.map((n) => (
            <li key={n.id} className={styles.note}>
              <p className={ui.prose}>{n.body}</p>
              <span className={ui.muted}>
                {n.by} · {shortDate(n.createdAt.slice(0, 10))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
