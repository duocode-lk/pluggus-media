import { useSearchParams } from 'react-router';
import { longDate } from '../../lib/format';
import { useSeo } from '../../lib/seo';
import { useAuth } from '../useAuth';
import { qs, useAdminQuery } from '../ui/api';
import { Loaded, PageHead } from '../ui/parts';
import ui from '../ui/ui.module.css';
import { DayCard } from './DayCard';
import { addDays } from './dates';
import type { Roster } from './types';

/** Every shift on one day (today by default) across all running jobs: built for a phone. */
export function RosterPage() {
  useSeo({ title: 'Today' });
  const { can } = useAuth();
  const [search, setSearch] = useSearchParams();
  const asked = search.get('date') ?? undefined;
  const query = useAdminQuery<Roster>(`/roster${qs({ date: asked })}`);
  const date = query.data?.date ?? asked;
  const go = (d: string) =>
    setSearch(d === query.data?.today ? {} : { date: d }, { replace: true });

  return (
    <>
      <PageHead
        title={!asked || asked === query.data?.today ? 'Today' : 'Roster'}
        sub={date ? longDate(date) : ' '}
      >
        {date && (
          <>
            <button
              className="btn"
              type="button"
              onClick={() => go(addDays(date, -1))}
              aria-label="Previous day"
            >
              ← Day before
            </button>
            {asked && asked !== query.data?.today && (
              <button className="btn" type="button" onClick={() => go(query.data?.today ?? date)}>
                Today
              </button>
            )}
            <button
              className="btn"
              type="button"
              onClick={() => go(addDays(date, 1))}
              aria-label="Next day"
            >
              Day after →
            </button>
          </>
        )}
      </PageHead>
      <Loaded query={query} what="roster">
        {(r) =>
          r.shifts.length === 0 ? (
            <p className="empty">No shifts on this day.</p>
          ) : (
            <>
              <p className={ui.muted} style={{ marginBottom: 12 }}>
                {r.shifts.length} shift{r.shifts.length === 1 ? '' : 's'} ·{' '}
                {r.shifts.reduce((n, s) => n + s.coverage.confirmed, 0)} of{' '}
                {r.shifts.reduce((n, s) => n + s.coverage.needed, 0)} people confirmed
              </p>
              {r.shifts.map((s) => (
                <DayCard
                  key={s.shift.id}
                  day={s}
                  today={r.today}
                  canMark={can('attendance.mark')}
                  canApprove={can('pay.approve')}
                />
              ))}
            </>
          )
        }
      </Loaded>
    </>
  );
}
