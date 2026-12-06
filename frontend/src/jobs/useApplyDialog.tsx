import { useState } from 'react';
import { Dialog } from '../components/Dialog';
import { ApplyForm } from '../forms/ApplyForm';
import { durationLabel, payLabel } from '../lib/format';
import type { PublicJob } from '../lib/types';

/** "Apply" on a job card opens this dialog (as in the prototype). */
export function useApplyDialog() {
  const [job, setJob] = useState<PublicJob | null>(null);
  const dialog = (
    <Dialog
      open={job !== null}
      onClose={() => setJob(null)}
      title={job ? `Apply: ${job.title}` : 'Apply'}
      subtitle={
        job
          ? [job.companyLabel, job.district, durationLabel(job), payLabel(job)]
              .filter(Boolean)
              .join(' · ')
          : undefined
      }
    >
      {job && <ApplyForm jobSlug={job.slug} idPrefix="dlg" />}
    </Dialog>
  );
  return { open: setJob, dialog };
}
