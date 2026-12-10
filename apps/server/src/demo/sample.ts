/**
 * Demo data built from the two sample rating letters in fixtures/. Clearly fictional customers and
 * sites; used by tests and by `npm run seed:demo`. Never loaded in production.
 */
import { eq } from "drizzle-orm";
import type { Db } from "../db/client.js";
import {
  customer,
  customerMatchKey,
  drawingTemplate,
  drawingTemplateRev,
  email,
  fieldValue,
  flag,
  job,
  partBForm,
  partBFormRev,
} from "../db/schema.js";
import { createJob } from "../jobs.js";

export async function seedDemo(db: Db, now = new Date("2026-12-10T01:00:00Z")) {
  const actor = "demo-seed";
  const [form] = await db.insert(partBForm).values({ name: "DEMO Part B form (placeholder until the real templates arrive)" }).returning();
  const [formRev] = await db
    .insert(partBFormRev)
    .values({ formId: form!.id, revision: "demo", fieldCount: 60, photoChecklist: ["Compliance plate", "VIN plate"] })
    .returning();
  const [tpl] = await db.insert(drawingTemplate).values({ name: "AE01 Truck and Quad Dog", configuration: "truck_quad_dog" }).returning();
  const [tplRev] = await db.insert(drawingTemplateRev).values({ templateId: tpl!.id, revision: "A", fieldCount: 20 }).returning();

  const [synergy] = await db.insert(customer).values({ name: "Synergy Produce (demo)", email: "transport@synergy.example" }).returning();
  const [ridge] = await db.insert(customer).values({ name: "Ridgeline Haulage (demo)", email: "ops@ridgeline.example" }).returning();
  await db.insert(customerMatchKey).values([
    { customerId: synergy!.id, kind: "domain", value: "synergy.example" },
    { customerId: ridge!.id, kind: "email", value: "ops@ridgeline.example" },
  ]);

  // AE-00001: Volvo FH from rating letter 212462, scheduled, some Part B values confirmed.
  const j1 = await createJob(
    db,
    {
      customerId: synergy!.id,
      customerName: synergy!.name,
      siteAddress: "12 Example Rd, Wetherill Park NSW",
      units: [{ role: "prime_mover", make: "Volvo", model: "FH 6X4T", vin: "YV5RP80D6MD212462", rego: "XQ12AB" }],
    },
    actor,
    now,
  );
  await db
    .update(job)
    .set({
      status: "scheduled",
      inspectionDate: "2026-12-15",
      partBFormRevId: formRev!.id,
      drawingTemplateRevId: tplRev!.id,
      addressConfirmedAt: now,
      locationComments: "Check in at the weighbridge office. Hi-vis and steel caps.",
    })
    .where(eq(job.id, j1.id));
  const confirmed = Array.from({ length: 42 }, (_, i) => ({ jobId: j1.id, key: `partb.demo.${i}`, value: "x", status: "confirmed" as const }));
  await db.insert(fieldValue).values(confirmed);
  await db.insert(fieldValue).values(
    Array.from({ length: 18 }, (_, i) => ({ jobId: j1.id, key: `drawing.f${i}`, value: String(1000 + i), unit: "mm" })),
  );

  // AE-00002: Kenworth K108 from rating letter 438512 with a dog trailer, new, address to confirm.
  const j2 = await createJob(
    db,
    {
      customerId: ridge!.id,
      customerName: ridge!.name,
      units: [
        { role: "prime_mover", make: "Kenworth", model: "K108", vin: "6F50000008A438512", rego: "KW108R" },
        { role: "trailer", make: "Demo Trailers", model: "Quad dog", vin: "6H9DEMO0000000001", rego: "TR001D" },
      ],
    },
    actor,
    now,
  );
  await db.insert(flag).values({ jobId: j2.id, type: "address_to_confirm", blocking: true });
  await db.insert(email).values({
    gmailMessageId: "demo-1",
    subject: "Fwd: PBS inspection - Kenworth K108",
    bodyText: "Hi Dean, please inspect our K108 and quad dog. Rating letter attached.",
    originalFrom: "ops@ridgeline.example",
    kind: "request",
    jobIds: [j2.id],
  });

  // AE-00003: customer to confirm, nothing else yet.
  const j3 = await createJob(db, { siteAddress: "Lot 4 Demo St, Goulburn NSW" }, actor, now);

  // AE-00004: closed job, hidden by default.
  const j4 = await createJob(
    db,
    { customerId: synergy!.id, customerName: synergy!.name, units: [{ make: "Volvo", model: "FM", vin: "YV2DEMO0000000004" }] },
    actor,
    now,
  );
  await db.update(job).set({ status: "closed", inspectionDate: "2026-11-20", closedAt: now }).where(eq(job.id, j4.id));

  return { jobIds: [j1.id, j2.id, j3.id, j4.id] };
}
