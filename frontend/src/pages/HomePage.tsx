import { Link } from 'react-router';
import { JobGrid } from '../jobs/JobGrid';
import { useApplyDialog } from '../jobs/useApplyDialog';
import { useJobs, useSettings } from '../lib/queries';
import { useSeo } from '../lib/seo';
import { AboutSection } from '../sections/AboutSection';
import { CompaniesSection } from '../sections/CompaniesSection';
import { ContactSection } from '../sections/ContactSection';
import { EventsSection } from '../sections/EventsSection';
import { JoinSection } from '../sections/JoinSection';
import { ServicesSection } from '../sections/ServicesSection';
import { AudienceCards } from '../sections/home/AudienceCards';
import { Hero } from '../sections/home/Hero';

/** One long scroll with every section, as in the approved prototype. */
export function HomePage() {
  useSeo({});
  const jobs = useJobs({ sort: 'featured', pageSize: '6' });
  const { data: settings } = useSettings();
  const apply = useApplyDialog();

  return (
    <>
      <Hero chips={jobs.data?.data ?? []} />
      <AudienceCards />
      <AboutSection />
      <ServicesSection />
      <section className="band" id="jobs" aria-labelledby="jobs-title">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <h2 id="jobs-title">Find your next job</h2>
              <p className="lede">
                Shifts from one day to one month, promotions, events and permanent roles. Apply
                here, or ask about any job on WhatsApp.
              </p>
            </div>
            <Link className="btn dark" to="/jobs">
              {jobs.data ? `See all ${jobs.data.total} jobs` : 'See all jobs'}
            </Link>
          </div>
          <JobGrid
            jobs={jobs.data?.data}
            loading={jobs.isPending}
            error={jobs.isError}
            onRetry={() => void jobs.refetch()}
            whatsapp={settings?.contact.whatsapp}
            onApply={apply.open}
            empty="New jobs are added every week. Register below to get alerts on WhatsApp."
          />
        </div>
      </section>
      <JoinSection />
      <CompaniesSection />
      <EventsSection />
      <ContactSection />
      {apply.dialog}
    </>
  );
}
