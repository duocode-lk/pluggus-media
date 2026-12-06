import { Router } from 'express';
import { env } from '../../config/env.js';
import { formatLKR } from '../../lib/money.js';
import { listableJobsWhere } from '../../services/public-jobs.js';
import { prisma } from '../../db.js';
import { JOB_TYPES, PAY_SUFFIX } from '../../shared/constants.js';

/** Search engines and social sites: the sitemap, and job pages Facebook can preview. */
export const shareRouter = Router();

const site = env.PUBLIC_SITE_URL.replace(/\/$/, '');
const STATIC_PATHS = [
  '/',
  '/jobs',
  '/about',
  '/services',
  '/events',
  '/join',
  '/companies',
  '/contact',
  '/privacy',
];

const xml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c] ?? c,
  );
const html = xml;

shareRouter.get('/sitemap.xml', async (_req, res) => {
  const jobs = await prisma.job.findMany({
    where: listableJobsWhere(),
    select: { slug: true, updatedAt: true },
    orderBy: { publishedAt: 'desc' },
  });
  const urls = [
    ...STATIC_PATHS.map((p) => `<url><loc>${xml(site + p)}</loc></url>`),
    ...jobs.map(
      (j) =>
        `<url><loc>${xml(`${site}/jobs/${j.slug}`)}</loc><lastmod>${j.updatedAt.toISOString().slice(0, 10)}</lastmod></url>`,
    ),
  ];
  res
    .type('application/xml')
    .set('Cache-Control', 'public, max-age=3600')
    .send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    );
});

/**
 * A tiny page with the job's Open Graph tags, for Facebook's crawler (it doesn't run JavaScript).
 * People who open it are sent straight on to the job on the website.
 */
shareRouter.get('/share/jobs/:slug', async (req, res) => {
  const job = await prisma.job.findFirst({
    where: { slug: req.params.slug, deletedAt: null, status: { not: 'DRAFT' } },
    select: {
      slug: true,
      title: true,
      type: true,
      district: true,
      payRate: true,
      payBasis: true,
      description: true,
    },
  });
  const target = job ? `${site}/jobs/${job.slug}` : `${site}/jobs`;
  const title = job ? `${job.title}, ${job.district} | Pluggus Media` : 'Jobs | Pluggus Media';
  const description = job
    ? `${JOB_TYPES[job.type]} · ${formatLKR(Number(job.payRate))} ${PAY_SUFFIX[job.payBasis]} · ${job.district}. ${job.description}`.slice(
        0,
        280,
      )
    : 'Part-time, promotion, event and permanent jobs across Sri Lanka.';
  // Facebook follows og:url, so it must be this page (which has the tags), not the website.
  const self = `${req.protocol}://${req.get('host')}${req.originalUrl.split('?')[0]}`;
  res
    .status(job ? 200 : 404)
    .type('html')
    .set('Cache-Control', 'public, max-age=600').send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${html(title)}</title>
<meta name="description" content="${html(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Pluggus Media">
<meta property="og:title" content="${html(title)}">
<meta property="og:description" content="${html(description)}">
<meta property="og:url" content="${html(self)}">
<meta property="og:image" content="${html(`${site}/og-image.jpg`)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="${html(target)}">
<meta http-equiv="refresh" content="0;url=${html(target)}">
</head>
<body><p><a href="${html(target)}">${job ? `View ${html(job.title)} on Pluggus Media` : 'See open jobs on Pluggus Media'}</a></p></body>
</html>
`);
});
