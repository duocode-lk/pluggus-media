import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Dialog } from '../../components/Dialog';
import { formatPhone } from '../../lib/format';
import { qs, send, useAdminMutation, useAdminQuery } from '../ui/api';
import ui from '../ui/ui.module.css';
import type { AdminCandidate } from './types';

interface Match {
  id: string;
  name: string;
  phone: string;
  district: string;
}

/** Finds the duplicate record and folds it into this one. */
export function MergeButton({ keep }: { keep: AdminCandidate }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [chosen, setChosen] = useState<Match | null>(null);
  const results = useAdminQuery<Match[]>(
    `/candidates/search${qs({ q: term })}`,
    open && term.length >= 2,
  );
  const merge = useAdminMutation(
    (duplicateId: string) => send(`/candidates/${keep.id}/merge`, 'POST', { duplicateId }),
    'Records merged',
  );
  const close = () => {
    setOpen(false);
    setChosen(null);
    setQ('');
    setTerm('');
  };

  return (
    <>
      <button className="btn" type="button" onClick={() => setOpen(true)}>
        Merge a duplicate
      </button>
      <Dialog
        open={open}
        onClose={close}
        title="Merge a duplicate"
        subtitle={`Find the other record for ${keep.name}. ${keep.name}'s record is kept.`}
      >
        {chosen ? (
          <div className={ui.form}>
            <p>
              <b>{chosen.name}</b> ({formatPhone(chosen.phone)}) will be merged into{' '}
              <b>{keep.name}</b>. Their applications, assignments and notes move across, and empty
              details are filled in from it. The duplicate is then hidden.
            </p>
            <div className={ui.dialogActions}>
              <button className="btn" type="button" onClick={() => setChosen(null)}>
                Back
              </button>
              <button
                className="btn pri"
                type="button"
                disabled={merge.isPending}
                onClick={() =>
                  merge.mutate(chosen.id, {
                    onSuccess: () => {
                      close();
                      void navigate(`/admin/candidates/${keep.id}`);
                    },
                  })
                }
              >
                Merge
              </button>
            </div>
          </div>
        ) : (
          <div className={ui.form}>
            <form
              role="search"
              className={ui.inline}
              onSubmit={(e) => {
                e.preventDefault();
                setTerm(q.trim());
              }}
            >
              <input
                type="search"
                aria-label="Name or phone"
                placeholder="Name or phone"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                style={{ flex: 1 }}
              />
              <button className={`btn ${ui.small}`} type="submit">
                Search
              </button>
            </form>
            {results.data && (
              <ul className={ui.list}>
                {results.data.filter((m) => m.id !== keep.id).length === 0 && (
                  <li className={ui.muted}>No other records found.</li>
                )}
                {results.data
                  .filter((m) => m.id !== keep.id)
                  .map((m) => (
                    <li key={m.id}>
                      <span>
                        <b>{m.name}</b>
                        <div className={ui.muted}>
                          {formatPhone(m.phone)} · {m.district}
                        </div>
                      </span>
                      <button
                        className={`btn ${ui.small}`}
                        type="button"
                        onClick={() => setChosen(m)}
                      >
                        Choose
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        )}
      </Dialog>
    </>
  );
}
