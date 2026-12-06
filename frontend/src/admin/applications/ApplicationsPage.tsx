import { useSeo } from '../../lib/seo';
import { PageHead } from '../ui/parts';
import { ApplicationsList } from './ApplicationsList';

export function ApplicationsPage() {
  useSeo({ title: 'Applications' });
  return (
    <>
      <PageHead title="Applications" sub="Everyone who applied for a job, newest first." />
      <ApplicationsList />
    </>
  );
}
