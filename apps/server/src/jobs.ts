import { STATUSES, formatJobId, jobFolderName, type JobStatus } from "@ae/rules";
import { sql, type SQL } from "drizzle-orm";
import type { Db } from "./db/client.js";
import { auditEvent, job, jobSeq, vehicleUnit } from "./db/schema.js";

export interface JobListQuery {
  status?: JobStatus;
  q?: string;
  showClosed?: boolean;
  sort?: "date" | "id";
  dir?: "asc" | "desc";
}

export interface JobListRow {
  id: string;
  status: JobStatus;
  customer: string | null;
  vehicle: string;
  vins: string[];
  location: string | null;
  inspectionDate: string | null;
  partBConfirmedPct: number;
  measurementsEnteredPct: number;
  openFlags: number;
}

function likeTerm(term: string): string {
  return `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Keyword search across job ID, customer, VIN, rego, make, model, address, location comments and email text. */
function termMatches(term: string): SQL {
  const t = likeTerm(term);
  return sql`(
    j.id ILIKE ${t}
    OR c.name ILIKE ${t} OR c.contact_name ILIKE ${t} OR c.email ILIKE ${t}
    OR j.site_address ILIKE ${t} OR j.location_comments ILIKE ${t} OR j.site_contact ILIKE ${t}
    OR EXISTS (SELECT 1 FROM vehicle_unit vu WHERE vu.job_id = j.id AND (
         vu.vin ILIKE ${t} OR vu.rego ILIKE ${t} OR vu.make ILIKE ${t} OR vu.model ILIKE ${t}
         OR (coalesce(vu.make,'') || ' ' || coalesce(vu.model,'')) ILIKE ${t}))
    OR EXISTS (SELECT 1 FROM email e WHERE e.job_ids @> jsonb_build_array(j.id) AND (
         e.subject ILIKE ${t} OR e.body_text ILIKE ${t} OR e.original_from ILIKE ${t} OR e.original_from_name ILIKE ${t}))
  )`;
}

export async function listJobs(db: Db, query: JobListQuery = {}): Promise<JobListRow[]> {
  const where: SQL[] = [];
  if (query.status) where.push(sql`j.status = ${query.status}`);
  // Closed jobs are hidden unless the toggle is on, for search too.
  if (!query.showClosed) where.push(sql`j.status <> 'closed'`);
  const terms = (query.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 8);
  for (const term of terms) where.push(termMatches(term));

  const dir = query.dir === "desc" ? sql`DESC` : sql`ASC`;
  const order =
    query.sort === "id" ? sql`j.seq ${dir}` : sql`j.inspection_date ${dir} NULLS LAST, j.seq ${dir}`;
  const whereSql = where.length ? sql`WHERE ${sql.join(where, sql` AND `)}` : sql``;

  const res = await db.execute(sql`
    SELECT
      j.id, j.status, c.name AS customer, j.site_address AS location, j.inspection_date::text AS inspection_date,
      coalesce((SELECT json_agg(json_build_object('make', vu.make, 'model', vu.model, 'vin', vu.vin) ORDER BY vu.position)
                FROM vehicle_unit vu WHERE vu.job_id = j.id), '[]'::json) AS units,
      CASE WHEN f.field_count > 0 THEN
        (SELECT count(*) FROM field_value fv WHERE fv.job_id = j.id AND fv.key LIKE 'partb.%'
           AND fv.status IN ('confirmed','changed'))::float / f.field_count ELSE 0 END AS partb_ratio,
      CASE WHEN t.field_count > 0 THEN
        (SELECT count(*) FROM field_value fv WHERE fv.job_id = j.id AND fv.key LIKE 'drawing.%'
           AND coalesce(fv.value,'') <> '')::float / t.field_count ELSE 0 END AS measure_ratio,
      (SELECT count(*) FROM flag fl WHERE fl.job_id = j.id AND fl.status = 'open')::int AS open_flags
    FROM job j
    LEFT JOIN customer c ON c.id = j.customer_id
    LEFT JOIN part_b_form_rev f ON f.id = j.part_b_form_rev_id
    LEFT JOIN drawing_template_rev t ON t.id = j.drawing_template_rev_id
    ${whereSql}
    ORDER BY ${order}
  `);

  return (res.rows as Record<string, unknown>[]).map((r) => {
    const units = (typeof r.units === "string" ? JSON.parse(r.units) : r.units) as { make: string | null; model: string | null; vin: string | null }[];
    return {
      id: String(r.id),
      status: r.status as JobStatus,
      customer: (r.customer as string | null) ?? null,
      vehicle: units
        .map((u) => [u.make, u.model].filter(Boolean).join(" "))
        .filter(Boolean)
        .join(" + "),
      vins: units.map((u) => u.vin).filter((v): v is string => !!v),
      location: (r.location as string | null) ?? null,
      inspectionDate: (r.inspection_date as string | null) ?? null,
      partBConfirmedPct: pct(Number(r.partb_ratio)),
      measurementsEnteredPct: pct(Number(r.measure_ratio)),
      openFlags: Number(r.open_flags),
    };
  });
}

const pct = (ratio: number) => (Number.isFinite(ratio) ? Math.min(100, Math.round(ratio * 100)) : 0);

export function isStatus(s: unknown): s is JobStatus {
  return typeof s === "string" && (STATUSES as readonly string[]).includes(s);
}

export interface NewJobInput {
  customerId?: number | null;
  customerName?: string | null;
  siteAddress?: string | null;
  units?: { role?: "prime_mover" | "rigid_truck" | "trailer" | "dolly"; make?: string; model?: string; vin?: string; rego?: string }[];
  receivedAt?: Date;
  groupId?: string | null;
}

/** Creates a job with the next Job ID. Job IDs come from a sequence and are never reused. */
export async function createJob(db: Db, input: NewJobInput, actor: string, now = new Date()) {
  return db.transaction(async (tx) => {
    const seqRes = await tx.execute(sql`SELECT nextval(${sql.raw(`'${jobSeq.seqName}'`)})::int AS n`);
    const seq = Number((seqRes.rows[0] as { n: number }).n);
    const id = formatJobId(seq);
    const [row] = await tx
      .insert(job)
      .values({
        id,
        seq,
        customerId: input.customerId ?? null,
        siteAddress: input.siteAddress ?? null,
        receivedAt: input.receivedAt ?? now,
        groupId: input.groupId ?? null,
        driveFolderName: jobFolderName(id, input.customerName ?? null, now),
        createdAt: now,
        updatedAt: now,
      })
      .returning();
    for (const [i, u] of (input.units ?? []).entries()) {
      await tx.insert(vehicleUnit).values({ jobId: id, position: i, role: u.role, make: u.make, model: u.model, vin: u.vin, rego: u.rego });
    }
    await tx.insert(auditEvent).values({ jobId: id, actor, action: "job.created", after: { id, status: "new" } });
    return row!;
  });
}
