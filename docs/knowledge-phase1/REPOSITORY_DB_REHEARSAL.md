# K1-03 repository and DB integration rehearsal — 2026-12-21

Status: FULL GIT TREE SCREENING COMPLETE; EMBEDDED DB LEGACY REHEARSAL COMPLETE WITH BLOCKERS. New policy integration, office compatibility and independent acceptance NOT_RUN. Related #21; prior drafts #25 and #26 are unchanged. No production connection or migration. 

## TLS remediation and source provenance

The previous Git SSL failure was the default trust bundle, not a GitHub login failure. The execution environment provided a trusted proxy CA bundle through SSL_CERT_FILE. Passing it explicitly as GIT_SSL_CAINFO with http.sslVerify=true made ls-remote succeed; the isolated clone records http.sslCAInfo at repository scope only and http.sslVerify=true. No global trust changes, certificate download from untrusted sources or verification bypass. Never reuse the literal CA path on another host; use its trusted administrator-provisioned CA. Example in this execution environment:

    GIT_SSL_CAINFO="$SSL_CERT_FILE" git -c http.sslVerify=true ls-remote https://github.com/teneyes25/intranet-part1.git refs/heads/main

Full non-shallow isolated clone; explicit refs/pull/N/head fetched into local refs/preflight/prN for #8–15, #18, #25, #26. Main 819652c05eb82b944ac1ede142296772dbca75d0; all 11 PR heads matched the previous preflight. No push, branch merge, office deployment or DB connection.

## Full Git merge-tree simulation

Git 2.56.1. All 23 whole-tree simulations returned 0. Pairwise and cumulative result tree IDs are shown below. Cumulative merges use local synthetic commit-tree parents, not actual merges into refs; #18 only appears in the final diagnostic candidate and remains excluded from intended rollout. No semantic acceptance implied. Earlier preflight CLI executed against the full clone for main/#11 and #11/#18 (exit 0 both); its seven synthetic tests passed again.

| Candidate | Left commit | Right commit | Result tree |
|---|---|---|---|
| origin/main / refs/preflight/pr8 | `819652c05eb8` | `4cd3c011299d` | `ad2e10f44a76c9221aee20ea3ab6835672366763` |
| origin/main / refs/preflight/pr9 | `819652c05eb8` | `0ef1e7dee666` | `6fd697e0d28030e1de63bc55529ddf55bd672ca9` |
| origin/main / refs/preflight/pr10 | `819652c05eb8` | `40207cbbf62a` | `56911a1974eb111b6db7771c1e1cdefaaa0b5623` |
| origin/main / refs/preflight/pr11 | `819652c05eb8` | `b86551272bcc` | `72dd5e3f90547474fdedc748167d1c0c1c6cb075` |
| origin/main / refs/preflight/pr12 | `819652c05eb8` | `323e3b637ab2` | `f169bdbbc82a64a43c4e8cb4d0f421c8984bdd28` |
| origin/main / refs/preflight/pr13 | `819652c05eb8` | `6ee7cba6f718` | `bf24f02fac036fc8b485cc187ff4444fe8446d24` |
| origin/main / refs/preflight/pr14 | `819652c05eb8` | `b81dba936c88` | `81d218b1d357871d6d3826e0e8750bd9ad1139f1` |
| origin/main / refs/preflight/pr15 | `819652c05eb8` | `9e87be1f31c1` | `aea6c2418216f4a2f158182ccb16af9b0f453e8a` |
| origin/main / refs/preflight/pr18 | `819652c05eb8` | `cf9100e83591` | `1cc28dc1f2364bb4e4d52623e00d397030370487` |
| origin/main / refs/preflight/pr25 | `819652c05eb8` | `d67413a7f3f4` | `7504f580ee47d4ff595f36414046907956c78d86` |
| origin/main / refs/preflight/pr26 | `819652c05eb8` | `c3fdbd36bc6b` | `b5cedd33c5658ff2ea473232f1497631d22c4115` |
| refs/preflight/pr11 / refs/preflight/pr15 | `b86551272bcc` | `9e87be1f31c1` | `dc391aba687005333904f647fec39cfb852d58a5` |
| refs/preflight/pr11 / refs/preflight/pr18 | `b86551272bcc` | `cf9100e83591` | `befbf45be84b55fa4db5b5ad690f7408d47d51fc` |
| refs/preflight/pr15 / refs/preflight/pr18 | `9e87be1f31c1` | `cf9100e83591` | `6c863d7f3ae1a7c6a732405104e3eca8cd2d4aad` |
| refs/preflight/pr11 / refs/preflight/pr25 | `b86551272bcc` | `d67413a7f3f4` | `5eff3285baca81e33798001451ba3b4695ac10df` |
| refs/preflight/pr15 / refs/preflight/pr25 | `9e87be1f31c1` | `d67413a7f3f4` | `3befd1103f8cdd9de79c97c4b3116bbd432042a5` |
| refs/preflight/pr18 / refs/preflight/pr25 | `cf9100e83591` | `d67413a7f3f4` | `162d3bf99c7ca435531dd21243b161a28ab491aa` |
| refs/preflight/pr25 / refs/preflight/pr26 | `d67413a7f3f4` | `c3fdbd36bc6b` | `5d84b6b252e84dd571cb34d8274b480f41e14aa8` |
| cumulative candidate + #25 | `819652c05eb8` | `d67413a7f3f4` | `7504f580ee47d4ff595f36414046907956c78d86` |
| cumulative candidate + #26 | `a3f7a5db6022` | `c3fdbd36bc6b` | `5d84b6b252e84dd571cb34d8274b480f41e14aa8` |
| cumulative candidate + #11 | `f456b9bf99b0` | `b86551272bcc` | `02dd37428443f816bb1a7517034583d72fa30a51` |
| cumulative candidate + #15 | `33a084b12087` | `9e87be1f31c1` | `1e76a56b69982ae8053059d439d701d977af9601` |
| cumulative candidate + #18 | `17958d7ff928` | `cf9100e83591` | `fa50bde5ab64da5cb35185f8a8ce5eabc9a121ba` |


Reproduction: git merge-tree --write-tree --name-only LEFT RIGHT on the pinned SHA pairs; for cumulative tests create a synthetic commit with git commit-tree TREE -p LEFT -p RIGHT, feed its SHA to the next check. Exact synthetic commit SHAs depend on author/time/message; tree IDs do not. Store only in isolated clone. See INTEGRATION_PREFLIGHT.md in #26 for historical SHA list.

## Application and DB preparation

The diagnostic main + #25 + #26 + #11 tree is 02dd37428443f816bb1a7517034583d72fa30a51; local-only synthetic commit 33a084b12087354a40e5ca24cb5578a81a9c0643. It is NOT a deployment candidate (includes obsolete routes and group policy). No ERP or document-tree #18 included in DB candidate. Node 24.24.0, npm 11.21.3, Prisma 5.22.0, PGlite 0.5.2 + pglite-pgvector 0.0.3 (both already present in main lockfile). Isolated npm ci --ignore-scripts --no-audit --no-fund installed 800 packages with strict SSL enabled. Prisma validate and generate passed; typecheck passed. Schema diff against main adds only Knowledge models and one legacy migration, no alterations to prior migration files.

Reproduce in a controlled isolated checkout of this draft with npm ci --ignore-scripts after fetching the pinned main and #11 commits:

    node scripts/knowledge/db-integration-preflight.mjs

This script uses Git-pinned SQL, not a connection string. It opens a fresh in-memory PGlite PostgreSQL engine with pgvector, applies all 12 main migration SQL files and 1 legacy Knowledge migration (no Prisma migration ledger populated), inserts synthetic document/user rows, checks existing non-Knowledge columns, constraints and indexes plus the two synthetic rows are unchanged, and verifies the 6 expected catalog tables. It confirms composite document FK rejects foreign tenant, old global version-ID uniqueness, and probes reproducible legacy constraint gaps. No live DB data, seed scripts or external URLs used.

Results: 13/13 SQL migrations execute; four positive checks true.
- P0: old DB accepts activeVersionId pointing at another tenant's version. Database constraint gap proven in synthetic DB, NOT proof of route exploit.
- P0: old staff group can reference a missing user. New explicit-grant table absent; kind/release/reviewVersion missing. Old groups must not be auto-converted to grants.
- P0: version IDs globally unique in legacy schema (not a full tenant/document/version key). Add scoped unique key and FK constraints for current/review pointers without dropping legacy PK blindly.

Regression: #25 existing pure-policy tests 14/14 pass on diagnostic tree. Old prototype tests 9/9 pass. The npm test:knowledge script's tsx CLI hit local IPC listen EPERM; same 46 TypeScript tests executed using node --import tsx --test with test database and AWS credentials unset: 42 pass, 0 fail, 4 skip (3 native PostgreSQL concurrency checks and 1 remote S3 connection). No remote S3 success claimed. This is developer validation, not CODEX.

## Required next migration design and release gates

1. Wait for exact #25 CODEX review; confirm owner-approved tenant membership assignment. Current office runtime Git SHA and actual applied migration names/checksums unknown. On authorized local host capture git rev-parse HEAD, git status --short, Docker Compose service status; DB administrator use a read-only catalog query for public table/columns, constraints and _prisma_migrations migration name/checksum/finished_at/rolled_back_at (if present). Do not copy business rows or credentials into public repository. Do not infer old Knowledge tables absent from Git state.
2. Use an additive migration with explicit, deny-by-default tenant membership and staff grants; link user only to authenticated, current approved identity. Unknown legacy classification/ownership must remain unavailable until recorded owner review, not automatically grant or release. No reinterpretation of legacy groups or ADMIN.
3. Maintain existing migration bytes and names. Design a scoped unique version key (tenant, document, version); current/review pointer composite FK validates same tenant and document. Nullable pointers permissible only under defined lifecycle. Keep separate approval and publication axes and explicit lifecycle state constraints. Validate incompatible historical rows in isolated restoration; report, quarantine and seek owner decision rather than silently deleting, resetting or promoting. Protect retained versions from unintended cascading deletion.
4. Re-check fresh staff/grants and document/version state in transactional mutation with revision CAS and lease fence. Test tenant boundaries, no grant, inactive user, revoked/old version, approval not equal release, and rejected stale concurrent state. Metadata/search/preview/bytes/relations need the same gate. No legacy dev routes in application integration.
5. Native Postgres/pgvector fresh migration and upgrade from restored synthetic representative baseline, Prisma migrate status/deploy against isolated DB, Prisma drift comparison, full typecheck/build/HTTP authorization, backup/restore and office inventory are additional gates. PGlite does not replace native concurrent/Prisma migration behavior. Remote S3 and large-file proof remain #22.

Full build, production deploy, real DB, office version and migration ledger, native PostgreSQL concurrency, actual S3, end-to-end route enforcement and restore remain NOT_RUN. No independent review approval claimed. Rollback for this preparation: discard draft branch and isolated clone/temporary DB; no persistent business state changed.
