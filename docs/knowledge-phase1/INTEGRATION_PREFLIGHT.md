# K1-03 integration preflight — 2026-12-21

Status: PREPARATION COMPLETE; integration and independent acceptance pending.
Tracking: #21 (depends on #20). This is separate from draft #25. No change to application code, schema, Compose, deployment, office runtime or historical PRs.

## Pinned snapshots

GitHub compare confirmed main identical to 819652c05eb82b944ac1ede142296772dbca75d0 at inspection. Office deployed SHA remains UNKNOWN. The legacy and ERP stacks share old ancestor 8a37a5e7e585a30d7c74f859251cbcaecffed6d1.

| PR | Head SHA | Relationship |
|---|---|---|
| #8 | 4cd3c011299d0d0c37de9d51668a4760d6b3d46d | old cloud-agent base; prototype |
| #9 | 0ef1e7dee66655b96e1ab327aead75ad6d2bf502 | #8 |
| #10 | 40207cbbf62a6089d48e61bafa0234558d3c5833 | #9 |
| #11 | b86551272bcc0e89f59d084dfe67d2ad384c03f1 | #10; +11/-2 against main |
| #12 | 323e3b637ab27f8d6f1b22e3e0653a1d00145760 | old main |
| #13 | 6ee7cba6f71801f597552a494f35104e8f788f0c | #12 |
| #14 | b81dba936c880893221886e310c0dfb8cff61cb5 | #13 |
| #15 | 9e87be1f31c1b6f7311c8ca23863e753c6baf1df | #14; +5/-2 against main |
| #18 | cf9100e835910a1440d888d236b5eecb052ac331 | current main; +6/-0; documented permission/data-loss concerns |
| #25 | d67413a7f3f455e4288f5c5a6c107621a7604d6a | current main; +2/-0; policy only; no review submission observed |

#8–11 and #12–15 are stacked; their GitHub mergeable flags refer to their respective base branches, not combined deployment. #25 adds five files; it has no path overlap with these stacks. That is not proof of compatibility.

## File-level checks

Method: GitHub compare and changed-filename lists, then fetch 16 exact-ref file snapshots and verify each git hash-object against its returned blob SHA. Run git merge-file --stdout --diff3 with the pinned common ancestor on selected overlapping files. No checkouts or writes to GitHub branches were involved in these checks. Direct Git clone/ls-remote was blocked by certificate verification; no TLS bypass. The following were selected **file-level** tests only, not a full repository merge-tree, and did not execute the generated application.

| Pair | File | Result |
|---|---|---|
| main / #11 | prisma/schema.prisma | TEXT_CLEAN |
| main / #11 | src/features/approval/actions.ts | TEXT_CLEAN |
| main / #11 | src/config/navigation.ts | TEXT_CLEAN |
| main / #15 | src/config/navigation.ts | TEXT_CLEAN |
| #11 / #15 | src/config/navigation.ts | TEXT_CLEAN |
| #11 / #18 | prisma/schema.prisma | TEXT_CLEAN |
| #11 / #18 | src/config/navigation.ts | TEXT_CLEAN |
| #15 / #18 | docker-compose.yml | TEXT_CLEAN |
| #15 / #18 | src/config/navigation.ts | TEXT_CLEAN |

9/9 exit 0; zero textual conflict groups. Semantic checks are still required: main has DocumentBox / DocumentBoxManager (legacy #11 has DocumentCategory) and the trial schema retains current models plus Knowledge tables. This does not establish Prisma validity, migration consistency or live schema compatibility. The trial approval file contains both current archive logic and the obsolete no-op Knowledge hook. Menus can contain both dev routes and ERP, but visibility is not authorization. The Compose trial retains ERP private volume and healthcheck settings; runtime behavior is untested.

Additional path overlaps with old main: #11 and current main share schema, navigation, approval actions. #11 and #18 share schema/navigation; #11 and #15 share navigation; #15 and #18 share navigation/Compose. #11 also changes dependency lockfiles, configuration and cloud-agent scripts inherited from its old base. Do not bulk merge or replace these files.

## Decisions and next implementation boundary

| Priority | Evidence | Required treatment |
|---|---|---|
| P0 | #11 knowledge/auth-context.ts, types.ts, service.ts (authorized/search/download/assignStaffGroups); old authorization uses groups, ACL revision/TTL and sync-service. #25 uses explicit grants and lifecycle. | Reuse authentication's fresh DB user lookup pattern only; replace authorization path with persisted tenant-scoped explicit grants, fresh session and per-version policy check; deny unknown/missing/failed reads; no automatic grants from old groups, ADMIN or document box manager. Do not expose old dev status/search routes. Include metadata/counts/preview/download/relations/jobs. |
| P0 | #11 schema: KnowledgeDocument has approvedVersionId/activeVersionId, revoked and stateRevision; version has processing status; no independent kind/reviewVersion/release lifecycle or new grant model. Legacy version primary key is global. | Preserve main schema and existing migrations unchanged. Design additive Knowledge lifecycle/grants migration against main after #20 review, with tenant/document/version ownership checks and restrictive defaults. Inventory existing Knowledge tables and migration history in isolated copy; do not infer absence or reset. Migration must not promote legacy groups or expose existing records. |
| P0 | #18 PR description records unsafe initialization/deletion, unauthorized listing/detail, cycles; main archive-approval creates board post and shared record; old intranet-bridge hook currently no-op. | Keep #18 out of first integration. No auto-ingest from approval/archive and no inherited board permissions; test direct URL, list/search and attachment access, revocation and no mutation on read. Preserve existing electronic approval behavior. |
| P1 | #11 repository uses parameterized tenant/document lookups, stateRevision CAS, event sequencing, lease owner/fence/expiry; service index publishes activeVersionId. | Selectively reuse reviewed SQL executor, transaction, CAS, lease and recovery patterns; integrate new lifecycle with atomic approval/version/release and grant rechecks. Index publication must not collapse workflow approval/release. Prove concurrent grant revocation and stale lease failure. |
| P1 | #11 storage.ts / s3-storage.ts expose Buffer for put/get; limits.ts max originals/previews 1 MiB. | Reuse object error classification, prefix isolation and uncertain-write reconciliation design, not Buffer for 512 MiB. #22 streaming/multipart, bounded memory, immutable keys, verified hash, private authenticated downloads; remote S3 proof NOT_RUN. |
| P1 | #15 ERP changes Compose/Dockerfile/navigation; #18 changes Compose/entrypoint/nginx. | Keep ERP and document tree rollout separate. Preserve ERP volume/healthchecks; no production port/runtime/package changes in this increment. Integrate nav only behind permission/feature checks when routes exist. |

Sequence: (1) CODEX exact-head #25 review and resolve any blockers; (2) establish isolated full Git checkout and immutable baseline + office read-only revision/migration inventory; (3) additive catalog/grant/schema and isolated DB migration tests; (4) authenticated service integration with negative HTTP/DB/worker tests; (5) #22 storage and #23 UI; (6) restore and pilot. #21 remains open.

## Repeatable preflight tool

Run from a full authenticated local checkout (fetch refs separately using authorized normal Git transport; never disable TLS):

    python scripts/knowledge/knowledge-integration-preflight.py --repo . 819652c05eb82b944ac1ede142296772dbca75d0 b86551272bcc0e89f59d084dfe67d2ad384c03f1
    python scripts/knowledge/knowledge-integration-preflight.py --repo . b86551272bcc0e89f59d084dfe67d2ad384c03f1 cf9100e835910a1440d888d236b5eecb052ac331
    python -m unittest discover -s scripts/knowledge -p test_knowledge_integration_preflight.py -v

CLI compares exact commit IDs, checks common changed paths, distinguishes identical/text-clean/conflicts/unsupported entries, and leaves checkout, refs and object store unchanged. Exit 0 is only supported text screening; 2 = overlap conflict or NOT_RUN; 3 = unable to evaluate. Renames treated as add/delete. No full merge simulation or semantic verdict. Test fixture suite: Python 3.12.16, Git 2.56.1, 7 PASS, 0 FAIL, using temporary synthetic repositories (including conflict, binary, deletion, identical, disjoint, non-SHA rejection). First fixture run failed because two identical snapshot commits were created with the same message and timestamp; fixture now makes distinct commits, rerun passed.

Full repo CLI execution, full git merge-tree, Prisma validate/generate, actual migration, full build, HTTP session/grant enforcement, concurrent workers, S3, restore and office runtime: NOT_RUN. Nothing is deployed or independently accepted. No business originals or secrets in this increment.
