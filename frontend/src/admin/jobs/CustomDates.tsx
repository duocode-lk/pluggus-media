import { useState } from 'react';
import { type Control, type UseFormSetValue, useWatch } from 'react-hook-form';
import { shortDate } from '../../lib/format';
import type { JobInput, JobValues } from '../../shared/admin';
import ui from '../ui/ui.module.css';
import styles from './Jobs.module.css';

/** For "selected dates" jobs: add dates one by one; each becomes a shift. */
export function CustomDates({
  control,
  setValue,
  error,
}: {
  control: Control<JobInput, unknown, JobValues>;
  setValue: UseFormSetValue<JobInput>;
  error?: string;
}) {
  const dates = (useWatch({ control, name: 'customDates' }) ?? []) as string[];
  const [pick, setPick] = useState('');
  const update = (next: string[]) =>
    setValue('customDates', [...new Set(next)].sort(), { shouldDirty: true, shouldValidate: true });

  return (
    <fieldset aria-describedby={error ? 'j-dates-error' : undefined}>
      <legend>Dates</legend>
      <div className={ui.inline}>
        <input
          id="j-date-pick"
          type="date"
          aria-label="Date to add"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
          style={{ width: 'auto' }}
        />
        <button
          className={`btn ${ui.small}`}
          type="button"
          disabled={!pick}
          onClick={() => {
            update([...dates, pick]);
            setPick('');
          }}
        >
          Add date
        </button>
      </div>
      {dates.length > 0 ? (
        <ul className={styles.dates}>
          {dates.map((d) => (
            <li key={d}>
              {shortDate(d)}
              <button
                type="button"
                aria-label={`Remove ${shortDate(d)}`}
                onClick={() => update(dates.filter((x) => x !== d))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No dates yet.</p>
      )}
      {error && (
        <span className="field-error" id="j-dates-error" role="alert">
          {error}
        </span>
      )}
    </fieldset>
  );
}
