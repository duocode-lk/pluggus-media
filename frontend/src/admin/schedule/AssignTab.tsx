import { useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/Icon';
import { formatPhone, shortDate } from '../../lib/format';
import { waLink } from '../../lib/whatsapp';
import { ASSIGNMENT_STATUSES, type AssignmentStatus } from '../../shared/admin';
import { AVAILABILITY, DISTRICTS, INTERESTS, LANGUAGES } from '../../shared/constants';
import { qs, send, useAdminMutation, useAdminQuery } from '../ui/api';
import { Badge, FilterSelect, Loaded, SearchBox } from '../ui/parts';
import { ASSIGNMENT_TONE } from '../ui/tones';
import ui from '../ui/ui.module.css';
import { type OfferJob, offerMessage } from './offer';
import styles from './Schedule.module.css';
import type { AssignCandidate, AssignResult, Schedule } from './types';

type Filters = Record<
  | 'q'
  | 'district'
  | 'availability'
  | 'interest'
  | 'language'
  | 'minAge'
  | 'maxAge'
  | 'minRating'
  | 'minReliability'
  | 'workedForClient',
  string
>;
const NO_FILTERS: Filters = {
  q: '',
  district: '',
  availability: '',
  interest: '',
  language: '',
  minAge: '',
  maxAge: '',
  minRating: '',
  minReliability: '',
  workedForClient: '',
};
type AddAs = 'OFFERED' | 'CONFIRMED' | 'STANDBY';
const ADD_AS: Record<AddAs, string> = {
  OFFERED: 'Offer',
  CONFIRMED: 'Confirm',
  STANDBY: 'Standby',
};

/** Find people for the job, add them, then send each an offer on WhatsApp. */
export function AssignTab({
  job,
}: {
  job: OfferJob & { id: string; district: string; hasClient: boolean };
}) {
  const schedule = useAdminQuery<Schedule>(`/jobs/${job.id}/schedule`);
  return (
    <Loaded query={schedule} what="schedule">
      {(s) => (
        <div className={ui.grid2}>
          <Finder job={job} s={s} />
          <Offers job={job} s={s} />
        </div>
      )}
    </Loaded>
  );
}

function Finder({
  job,
  s,
}: {
  job: { id: string; district: string; hasClient: boolean };
  s: Schedule;
}) {
  const [f, setF] = useState<Filters>({ ...NO_FILTERS, district: job.district });
  const set = (patch: Partial<Filters>) => setF((x) => ({ ...x, ...patch }));
  const upcoming = s.shifts.filter((x) => x.date >= s.today);
  const [allDays, setAllDays] = useState(true);
  const [days, setDays] = useState<string[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [as, setAs] = useState<AddAs>('OFFERED');
  const [result, setResult] = useState<AssignResult | null>(null);
  const shiftIds = allDays ? '' : days.join(',');
  const found = useAdminQuery<AssignCandidate[]>(
    `/jobs/${job.id}/assign/candidates${qs({ ...f, shiftIds })}`,
  );
  const add = useAdminMutation(
    () =>
      send<AssignResult>(`/jobs/${job.id}/assignments`, 'POST', {
        candidateIds: picked,
        allDays,
        shiftIds: allDays ? [] : days,
        status: as,
      }),
    (r) => `${r.created.length} added`,
  );
  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  const noDays = !allDays && days.length === 0;

  return (
    <section className={ui.panel}>
      <h2>Find people</h2>
      <div className={ui.toolbar}>
        <SearchBox value={f.q} onSearch={(q) => set({ q })} placeholder="Name or phone" />
      </div>
      <div className={ui.toolbar}>
        <FilterSelect
          label="District"
          value={f.district}
          options={DISTRICTS}
          onChange={(district) => set({ district })}
        />
        <FilterSelect
          label="Available"
          value={f.availability}
          options={AVAILABILITY}
          onChange={(availability) => set({ availability })}
          all="Any"
        />
        <FilterSelect
          label="Interested in"
          value={f.interest}
          options={INTERESTS}
          onChange={(interest) => set({ interest })}
          all="Any"
        />
        <FilterSelect
          label="Speaks"
          value={f.language}
          options={LANGUAGES}
          onChange={(language) => set({ language })}
          all="Any"
        />
        <FilterSelect
          label="Age from"
          value={f.minAge}
          options={AGES}
          onChange={(minAge) => set({ minAge })}
          all="Any"
        />
        <FilterSelect
          label="Age to"
          value={f.maxAge}
          options={AGES}
          onChange={(maxAge) => set({ maxAge })}
          all="Any"
        />
        <FilterSelect
          label="Rating"
          value={f.minRating}
          options={RATINGS}
          onChange={(minRating) => set({ minRating })}
          all="Any"
        />
        <FilterSelect
          label="Reliability"
          value={f.minReliability}
          options={RELIABILITY}
          onChange={(minReliability) => set({ minReliability })}
          all="Any"
        />
        {job.hasClient && (
          <label className={ui.inline} style={{ margin: 0, fontWeight: 500 }}>
            <input
              type="checkbox"
              checked={f.workedForClient === '1'}
              onChange={(e) => set({ workedForClient: e.target.checked ? '1' : '' })}
              style={{ width: 18, minHeight: 0 }}
            />
            Worked for this client
          </label>
        )}
      </div>

      <fieldset style={{ border: 0, padding: 0, margin: '0 0 14px' }}>
        <legend className={ui.muted} style={{ marginBottom: 6 }}>
          Which days
        </legend>
        <div className={styles.days}>
          <label>
            <input type="radio" name="which" checked={allDays} onChange={() => setAllDays(true)} />
            All days
          </label>
          <label>
            <input
              type="radio"
              name="which"
              checked={!allDays}
              onChange={() => setAllDays(false)}
            />
            Some days
          </label>
        </div>
        {!allDays && (
          <div className={styles.days} style={{ marginTop: 8 }}>
            {upcoming.length === 0 && <span className={ui.muted}>No days left on this job.</span>}
            {upcoming.map((sh) => (
              <label key={sh.id}>
                <input
                  type="checkbox"
                  checked={days.includes(sh.id)}
                  onChange={() => setDays(toggle(days, sh.id))}
                />
                {shortDate(sh.date)}{' '}
                <small>
                  {sh.coverage.confirmed}/{sh.coverage.needed}
                </small>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {result && <AddResult result={result} onClose={() => setResult(null)} />}

      <Loaded query={found} what="candidates">
        {(list) =>
          list.length === 0 ? (
            <p className="empty">Nobody matches. Try fewer filters.</p>
          ) : (
            <ul className={styles.results}>
              {list.map((c) => (
                <li key={c.id} className={styles.result}>
                  <input
                    type="checkbox"
                    aria-label={`Pick ${c.name}`}
                    checked={picked.includes(c.id)}
                    disabled={c.onJob !== null}
                    onChange={() => setPicked(toggle(picked, c.id))}
                  />
                  <div>
                    <Link to={`/admin/candidates/${c.id}`}>
                      <b>{c.name}</b>
                    </Link>
                    <div className={ui.muted}>
                      {c.district}
                      {c.age !== null && ` · ${c.age}`}
                      {c.languages.length > 0 &&
                        ` · ${c.languages.map((l) => LANGUAGES[l as keyof typeof LANGUAGES] ?? l).join(', ')}`}
                      {c.workedForClient && ' · worked for this client'}
                    </div>
                    {c.warnings.map((w) => (
                      <div key={w} className={styles.warn}>
                        <Icon name="alert" size={16} /> {w}
                      </div>
                    ))}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    {c.onJob ? (
                      <Badge
                        status={c.onJob}
                        labels={ASSIGNMENT_STATUSES}
                        tones={ASSIGNMENT_TONE}
                      />
                    ) : (
                      <>
                        <div>
                          {c.rating !== null ? (
                            `${'★'.repeat(c.rating)}`
                          ) : (
                            <span className={ui.muted}>No rating</span>
                          )}
                        </div>
                        <div className={ui.muted}>
                          {c.reliability !== null ? `${c.reliability}% reliable` : 'New'}
                        </div>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>

      {picked.length > 0 && (
        <div className={styles.sticky}>
          <span>
            {picked.length} picked ·{' '}
            {allDays ? 'all days' : `${days.length} day${days.length === 1 ? '' : 's'}`}
          </span>
          <span style={{ display: 'flex', gap: 8 }}>
            <select aria-label="Add as" value={as} onChange={(e) => setAs(e.target.value as AddAs)}>
              {Object.entries(ADD_AS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              className="btn pri"
              type="button"
              disabled={add.isPending || noDays}
              onClick={() =>
                add.mutate(undefined, {
                  onSuccess: (r) => {
                    setResult(r);
                    setPicked([]);
                  },
                })
              }
            >
              {noDays ? 'Pick days first' : `Add ${picked.length}`}
            </button>
          </span>
        </div>
      )}
    </section>
  );
}

const AGES = Object.fromEntries([18, 20, 25, 30, 35, 40, 50].map((n) => [String(n), String(n)]));
const RATINGS = { '3': '3★ and up', '4': '4★ and up', '5': '5★' };
const RELIABILITY = { '70': '70% and up', '80': '80% and up', '90': '90% and up' };

function AddResult({ result, onClose }: { result: AssignResult; onClose: () => void }) {
  const warned = result.created.filter((c) => (result.warnings[c.candidateId]?.length ?? 0) > 0);
  return (
    <div className={styles.notice} role="status">
      <p>
        <b>{result.created.length} added.</b> Send their offers under “Offers to send”.
      </p>
      {result.skipped.map((s) => (
        <p key={s.candidateId} className={ui.muted}>
          {s.name}: {s.reason}
        </p>
      ))}
      {warned.map((c) => (
        <p key={c.candidateId} className={styles.warn}>
          <Icon name="alert" size={16} /> {c.name}: {result.warnings[c.candidateId]?.join('; ')}
        </p>
      ))}
      <button className={`btn ${ui.small}`} type="button" onClick={onClose}>
        OK
      </button>
    </div>
  );
}

/** People offered work or put on standby, waiting for a reply. */
function Offers({ job, s }: { job: OfferJob; s: Schedule }) {
  const waiting = s.rows.filter((r) => r.status === 'OFFERED' || r.status === 'STANDBY');
  const reply = useAdminMutation(
    (v: { id: string; status: AssignmentStatus }) =>
      send(`/assignments/${v.id}`, 'PATCH', { status: v.status }),
    'Reply saved',
  );
  return (
    <section className={ui.panel}>
      <h2>Offers to send</h2>
      {waiting.length === 0 ? (
        <p className={ui.muted}>Nobody waiting for a reply.</p>
      ) : (
        <ul className={`${ui.list} ${styles.offers}`}>
          {waiting.map((r) => {
            const shifts = s.shifts.filter((x) => r.shiftIds.includes(x.id) && x.date >= s.today);
            const text = offerMessage(
              job,
              { name: r.candidate.name, rate: r.rate, standby: r.status === 'STANDBY' },
              shifts,
            );
            return (
              <li key={r.assignmentId}>
                <div className={ui.panelHead}>
                  <span>
                    <b>{r.candidate.name}</b>{' '}
                    <span className={ui.muted}>{formatPhone(r.candidate.phone)}</span>
                  </span>
                  <Badge status={r.status} labels={ASSIGNMENT_STATUSES} tones={ASSIGNMENT_TONE} />
                </div>
                <p className={styles.offer}>{text}</p>
                <div className={ui.actions}>
                  <a
                    className={`btn ${ui.small} wa`}
                    href={waLink(r.candidate.phone, text)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                  {r.status === 'OFFERED' && (
                    <button
                      className={`btn ${ui.small}`}
                      type="button"
                      disabled={reply.isPending}
                      onClick={() => reply.mutate({ id: r.assignmentId, status: 'CONFIRMED' })}
                    >
                      Said yes
                    </button>
                  )}
                  <button
                    className={`btn ${ui.small}`}
                    type="button"
                    disabled={reply.isPending}
                    onClick={() => reply.mutate({ id: r.assignmentId, status: 'DECLINED' })}
                  >
                    Said no
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
