import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../auth/middleware.js';
import { prisma } from '../../db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { HttpError } from '../../lib/errors.js';
import { optionalEnum, paginate, parseQuery } from '../../lib/http.js';
import { COMPANY_KINDS, companyInput, contactInput } from '../../shared/admin.js';
import { audit, found, idOf, num, searchText } from './util.js';

export const companiesRouter = Router();
const canView = requirePermission('companies.view');
const canManage = requirePermission('companies.manage');

const kinds = Object.keys(COMPANY_KINDS) as [
  keyof typeof COMPANY_KINDS,
  ...(keyof typeof COMPANY_KINDS)[],
];

const listQuery = z.object({
  q: searchText,
  kind: optionalEnum(kinds),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

const live = { deletedAt: null } as const;

companiesRouter.get('/companies', canView, async (req, res) => {
  const q = parseQuery(listQuery, req);
  const where: Prisma.CompanyWhereInput = {
    ...live,
    kind: q.kind,
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        { industry: { contains: q.q, mode: 'insensitive' } },
        { contacts: { some: { name: { contains: q.q, mode: 'insensitive' } } } },
      ],
    }),
  };
  const [total, rows] = await Promise.all([
    prisma.company.count({ where }),
    prisma.company.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
      include: {
        contacts: { select: { name: true, phone: true }, orderBy: { createdAt: 'asc' }, take: 1 },
        _count: { select: { jobs: { where: live }, requests: true } },
      },
    }),
  ]);
  const openJobs = await prisma.job.groupBy({
    by: ['companyId'],
    where: { ...live, status: 'OPEN', companyId: { in: rows.map((r) => r.id) } },
    _count: true,
  });
  const open = new Map(openJobs.map((g) => [g.companyId, g._count]));
  const data = rows.map((c) => ({
    id: c.id,
    name: c.name,
    kind: c.kind,
    industry: c.industry,
    district: c.district,
    mainContact: c.contacts[0] ?? null,
    jobs: c._count.jobs,
    openJobs: open.get(c.id) ?? 0,
    requests: c._count.requests,
  }));
  res.json(paginate(data, q.page, q.pageSize, total));
});

/** Short list for pickers on the job form. */
companiesRouter.get('/companies/options', requirePermission('jobs.manage'), async (_req, res) => {
  const rows = await prisma.company.findMany({
    where: live,
    select: { id: true, name: true, kind: true, industry: true },
    orderBy: { name: 'asc' },
  });
  res.json(rows);
});

companiesRouter.get('/companies/:id', canView, async (req, res) => {
  const id = idOf(req);
  const c = found(
    await prisma.company.findFirst({
      where: { id, ...live },
      include: {
        contacts: { orderBy: { createdAt: 'asc' } },
        jobs: {
          where: live,
          select: {
            id: true,
            title: true,
            status: true,
            type: true,
            startDate: true,
            endDate: true,
            peoplePerDay: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        requests: {
          select: { id: true, need: true, status: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    }),
    'Company',
  );
  const pay = await prisma.payLine.aggregate({
    where: { assignment: { job: { companyId: id } } },
    _sum: { amount: true },
  });
  const placed = await prisma.assignment.count({
    where: { job: { companyId: id }, status: { in: ['CONFIRMED', 'COMPLETED'] } },
  });
  res.json({
    company: {
      id: c.id,
      name: c.name,
      kind: c.kind,
      industry: c.industry,
      address: c.address,
      district: c.district,
      billingNotes: c.billingNotes,
      createdAt: c.createdAt.toISOString(),
    },
    contacts: c.contacts.map(({ id, name, role, phone, email }) => ({
      id,
      name,
      role,
      phone,
      email,
    })),
    jobs: c.jobs.map((j) => ({
      ...j,
      startDate: j.startDate?.toISOString().slice(0, 10) ?? null,
      endDate: j.endDate?.toISOString().slice(0, 10) ?? null,
    })),
    requests: c.requests.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    totals: { jobs: c.jobs.length, placed, staffPay: num(pay._sum.amount) ?? 0 },
  });
});

companiesRouter.post('/companies', canManage, async (req, res) => {
  const data = companyInput.parse(req.body);
  const c = await prisma.$transaction(async (tx) => {
    const created = await tx.company.create({ data });
    await audit(tx, req, 'Company', created.id, 'CREATE', null, created);
    return created;
  });
  res.status(201).json({ id: c.id });
});

companiesRouter.put('/companies/:id', canManage, async (req, res) => {
  const id = idOf(req);
  const data = companyInput.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const before = found(await tx.company.findFirst({ where: { id, ...live } }), 'Company');
    const after = await tx.company.update({ where: { id }, data });
    await audit(tx, req, 'Company', id, 'UPDATE', before, after);
  });
  res.json({ id });
});

/** Hidden, not erased: past jobs and pay keep their client. Refused while it has open jobs. */
companiesRouter.delete('/companies/:id', canManage, async (req, res) => {
  const id = idOf(req);
  await prisma.$transaction(async (tx) => {
    const before = found(await tx.company.findFirst({ where: { id, ...live } }), 'Company');
    const open = await tx.job.count({
      where: { companyId: id, ...live, status: { in: ['DRAFT', 'OPEN'] } },
    });
    if (open > 0)
      throw new HttpError(
        409,
        'COMPANY_IN_USE',
        'Close or delete this company’s draft and open jobs first',
      );
    await tx.company.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, req, 'Company', id, 'DELETE', before, null);
  });
  res.status(204).end();
});

companiesRouter.post('/companies/:id/contacts', canManage, async (req, res) => {
  const companyId = idOf(req);
  const data = contactInput.parse(req.body);
  found(await prisma.company.findFirst({ where: { id: companyId, ...live } }), 'Company');
  const contact = await prisma.$transaction(async (tx) => {
    const created = await tx.companyContact.create({ data: { ...data, companyId } });
    await audit(tx, req, 'CompanyContact', created.id, 'CREATE', null, created);
    return created;
  });
  res.status(201).json({ id: contact.id });
});

const contactOf = (req: Parameters<typeof idOf>[0]) => {
  const companyId = idOf(req);
  const contactId = idOf(req, 'contactId');
  return { companyId, contactId };
};

companiesRouter.put('/companies/:id/contacts/:contactId', canManage, async (req, res) => {
  const { companyId, contactId } = contactOf(req);
  const data = contactInput.parse(req.body);
  await prisma.$transaction(async (tx) => {
    const before = found(
      await tx.companyContact.findFirst({ where: { id: contactId, companyId } }),
      'Contact',
    );
    const after = await tx.companyContact.update({ where: { id: contactId }, data });
    await audit(tx, req, 'CompanyContact', contactId, 'UPDATE', before, after);
  });
  res.json({ id: contactId });
});

companiesRouter.delete('/companies/:id/contacts/:contactId', canManage, async (req, res) => {
  const { companyId, contactId } = contactOf(req);
  await prisma.$transaction(async (tx) => {
    const before = found(
      await tx.companyContact.findFirst({ where: { id: contactId, companyId } }),
      'Contact',
    );
    await tx.companyContact.delete({ where: { id: contactId } });
    await audit(tx, req, 'CompanyContact', contactId, 'DELETE', before, null);
  });
  res.status(204).end();
});
