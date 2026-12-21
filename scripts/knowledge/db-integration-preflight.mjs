/**
 * Pinned, embedded-DB rehearsal only. No DATABASE_URL, external DB, seed,
 * production credentials or migration ledger writes. Temporary memory DB.
 * Expected legacy gaps are diagnostic findings, not acceptance tests.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

const base = "819652c05eb82b944ac1ede142296772dbca75d0";
const legacy = "b86551272bcc0e89f59d084dfe67d2ad384c03f1";
const migration = "prisma/migrations/20261002120000_knowledge_v1/migration.sql";
const db = new PGlite({ extensions: { vector } });
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 });
const sql = (ref, path) => git("show", `${ref}:${path}`);
const rows = async (query, params = []) => (await db.query(query, params)).rows;
const report = { base, legacy, engine: "PGlite in-memory", applied: [], checks: {}, observedLegacyGaps: {} };
const snapshot = async () => ({
  columns: await rows(`SELECT table_name, column_name, ordinal_position, data_type, is_nullable, column_default
    FROM information_schema.columns WHERE table_schema='public' AND table_name NOT LIKE 'knowledge_%'
    ORDER BY table_name,ordinal_position`),
  constraints: await rows(`SELECT c.relname AS table_name, x.conname, pg_get_constraintdef(x.oid) AS definition
    FROM pg_constraint x JOIN pg_class c ON x.conrelid=c.oid JOIN pg_namespace n ON c.relnamespace=n.oid
    WHERE n.nspname='public' AND c.relname NOT LIKE 'knowledge_%' ORDER BY c.relname,x.conname`),
  indexes: await rows(`SELECT tablename,indexname,indexdef FROM pg_indexes
    WHERE schemaname='public' AND tablename NOT LIKE 'knowledge_%' ORDER BY tablename,indexname`),
});
try {
  assert.equal(git("rev-parse", "--verify", base + "^{commit}").trim(), base);
  assert.equal(git("rev-parse", "--verify", legacy + "^{commit}").trim(), legacy);
  const paths = git("ls-tree", "-r", "--name-only", base, "prisma/migrations").split("\n")
    .filter(p => p.endsWith("/migration.sql")).sort();
  assert.equal(paths.length, 12, "pinned baseline migration count");
  for (const path of paths) {
    await db.exec(sql(base, path));
    report.applied.push(path);
  }
  // Main baseline synthetic row, no real staff data.
  await db.query(`INSERT INTO "document_categories" ("id","name","slug","updatedAt") VALUES ($1,$2,$3,CURRENT_TIMESTAMP)`,
    ["synthetic-box", "Synthetic box", "synthetic-box"]);
  await db.query(`INSERT INTO "users" ("id","email","name","passwordHash","updatedAt") VALUES ($1,$2,$3,$4,CURRENT_TIMESTAMP)`,
    ["synthetic-user", "synthetic@example.invalid", "Synthetic user", "not-a-real-password-hash"]);
  const before = await snapshot();
  const boxBefore = await rows('SELECT * FROM "document_categories" WHERE "id"=$1', ["synthetic-box"]);
  const userBefore = await rows('SELECT * FROM "users" WHERE "id"=$1', ["synthetic-user"]);

  await db.exec(sql(legacy, migration));
  report.applied.push(migration);
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(await rows('SELECT * FROM "document_categories" WHERE "id"=$1', ["synthetic-box"]), boxBefore);
  assert.deepEqual(await rows('SELECT * FROM "users" WHERE "id"=$1', ["synthetic-user"]), userBefore);
  report.checks.existingCatalogAndSyntheticRowsPreserved = true;

  const names = (await rows("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'knowledge_%' ORDER BY tablename")).map(r => r.tablename);
  assert.deepEqual(names, ["knowledge_document_acls","knowledge_document_versions","knowledge_documents","knowledge_staff_groups","knowledge_sync_events","knowledge_sync_jobs"]);
  report.checks.sixExpectedTablesCreated = true;

  await db.query('INSERT INTO "knowledge_documents" ("id","tenantId","title") VALUES ($1,$2,$3),($1,$4,$3)', ["doc","tenant-a","Synthetic doc","tenant-b"]);
  const insertVersion = (versionId, tenantId, docId) => db.query(`INSERT INTO "knowledge_document_versions"
    ("id","tenantId","documentId","filename","mimeType","size","sha256","storageKey")
    VALUES ($1,$2,$3,'synthetic.txt','text/plain',1,'synthetic','synthetic')`, [versionId,tenantId,docId]);
  await insertVersion("version-b","tenant-b","doc");
  await assert.rejects(insertVersion("invalid-version","tenant-c","doc"), error => error.code === "23503");
  report.checks.foreignTenantDocumentVersionFkRejected = true;
  await assert.rejects(insertVersion("version-b","tenant-a","doc"), error => error.code === "23505");
  report.checks.legacyGloballyUniqueVersionId = true;

  // Deliberate violation accepted by the old DB model: proof of a gap in
  // constraints only, NOT proof of a current live route exploit.
  await db.query('UPDATE "knowledge_documents" SET "activeVersionId"=$1 WHERE "tenantId"=$2 AND "id"=$3',
    ["version-b","tenant-a","doc"]);
  const invalid = await rows('SELECT "activeVersionId" FROM "knowledge_documents" WHERE "tenantId"=$1 AND "id"=$2', ["tenant-a","doc"]);
  assert.equal(invalid[0].activeVersionId,"version-b");
  report.observedLegacyGaps.crossTenantActiveVersionPointerAccepted = true;

  await db.query('INSERT INTO "knowledge_staff_groups" ("id","tenantId","userId","groupId") VALUES ($1,$2,$3,$4)',
    ["synthetic-grant","tenant-a","missing-user","old-group"]);
  assert.equal((await rows('SELECT "userId" FROM "knowledge_staff_groups" WHERE "id"=$1',["synthetic-grant"]))[0].userId,"missing-user");
  report.observedLegacyGaps.oldGroupMayReferenceMissingUser = true;

  const cols = (await rows("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name='knowledge_documents'")).map(r=>r.column_name);
  for (const missing of ["kind","releaseState","reviewVersionId"]) assert.ok(!cols.includes(missing));
  report.observedLegacyGaps.newLifecycleColumnsAbsent = true;
  report.observedLegacyGaps.explicitGrantTableAbsent = !names.includes("knowledge_staff_grants");
  assert.equal(report.observedLegacyGaps.explicitGrantTableAbsent,true);
  report.status = "REHEARSAL_PASSED_WITH_KNOWN_LEGACY_GAPS";
} catch (error) {
  report.status = "FAILED";
  report.error = { name: error.name, code: error.code, message: error.message };
  process.exitCode = 1;
} finally {
  await db.close();
  console.log(JSON.stringify(report,null,2));
}
