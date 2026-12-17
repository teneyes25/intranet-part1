# Knowledge Phase 1 Architecture v1.0

2026-12-17. Status: reduced-scope design; implementation in increments; not deployed.
Decision owner: project owner. Implementation: GPT. Independent acceptance review: CODEX.
This public document contains technical requirements and synthetic examples only.

## Scope and baseline

Central originals, explicit access, version approval, metadata search, supplied previews and restore are required. A small RAG experiment on approved common documents is optional and separately accepted. Automatic ontology, PSD layer extraction, image similarity, Canva automation, ERP integration and external agent authentication are deferred.

Repository baseline: main `819652c05eb82b944ac1ede142296772dbca75d0`.
Existing Knowledge reference: PR #11 `b86551272bcc0e89f59d084dfe67d2ad384c03f1`, dependent on #8/#9/#10. These remain draft/unmerged. Main is not proof of the deployed office version. Review #18 document access and #12–15 ERP overlap before integration. No production Compose, DB or port changes in the first increment.

## Logical topology

```mermaid
flowchart TD
    U[Staff browser] --> A[Intranet session and API]
    A --> P[Current authorization policy]
    P --> K[Knowledge service]
    K --> D[(Catalog and job DB)]
    K --> S[Private storage adapter]
    S --> L[Local isolated storage]
    S --> C[Private S3 originals]
    D --> W[Bounded background worker]
    W --> S
    W --> I[Metadata and derived index]
    K --> I
    K --> R[Optional common-document RAG]
    R --> M[Approved model endpoint]
```

Arrows describe target interactions, not completed integration. The worker has separate internal capabilities, not a public user context. Requests pass fresh authorization before lookup and again before returning results or bytes. Index filters alone are not the authority.

Existing intranet remains the entry point. PostgreSQL catalog owns IDs, immutable versions, approvals, publication, explicit staff grants, provenance, jobs and audit records. Storage holds private bytes only. No public object URL or unauthenticated download route. Local remains default until actual S3 validation passes.

Onyx is an optional isolated experiment, not a dependency of registration/search/download. Only approved, released, explicitly export-approved common documents may enter it. Limited documents and derivatives must not enter its shared index. Direct tool/UI access must be restricted to the authorized pilot cohort. Export manifests and withdrawal deletion checks are necessary before any real export. External model transfer needs a recorded data-scope decision.

## Access and lifecycle

Use explicit server-side grants; never infer authorization from display names, client JSON, or ADMIN role alone. Initial grants are assigned by the authorized operator against approved staff identities. Context requires authenticated, active, approved staff and current grants loaded from the database.

| Action | Common confirmed material | Unreleased design |
|---|---|---|
| Discover, read, preview, download | Explicit common reader; active approved version only | Explicit design editor or approval manager; current review or approved version only |
| Upload/revise bytes | Explicit common registrar | Explicit design editor only |
| Approve/reject/revoke state | Approval manager | Approval manager; no implicit byte-write permission |
| Publish/release | Not applicable to common files | Approval manager, separately from content approval |
| Export to optional RAG | Explicit eligibility + approved released common material | Denied |

Approval manager may inspect current review versions for decision-making; common registrars may inspect their common registration workflow and design editors their design workflow. Generic readers cannot inspect pending versions. Revocation blocks content access even to managers through regular endpoints; a future recovery tool is separately scoped. Historical versions are not exposed by guessing version IDs. A new draft does not hide the previous approved version unless explicitly revoked.

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Review: submit version
    Review --> Approved: manager approves
    Review --> Rejected: manager rejects
    Approved --> Revoked: manager revokes
    Rejected --> Review: submit new version
```

Publication is a separate axis: UNRELEASED -> RELEASED requires a manager decision on an approved version and audit evidence. Approval never performs release. Release does not grant RAG export automatically. Revoke applies to future requests; already exported bytes cannot be recalled. In-flight downloads recheck before the first byte; already transmitted bytes cannot be recalled. Do not promise immediate cancellation of an already running stream in Phase 1.

Every preview, caption, chunk, relation, search hit and cache inherits the source restrictions. Relation results require access to both endpoints and their evidence. Counts, filenames and existence must not disclose inaccessible items. Disable shared content caches in the initial pilot; downloads use private/no-store responses.

## Data model and minimal ontology

- Document: tenantId, documentId, kind, owner, approval policy, release state, activeVersionId, reviewVersionId, stateRevision.
- Version: immutable versionId scoped to tenant/document, bytes, hash, media type, storage key, ingestion state, source locator. New bytes always create a new version.
- Staff grant: tenant, user, capability, active state. Do not map staff rank to arbitrary sales/design groups.
- Relation: typed source/target IDs, source version and locator, review status, verifier. Start with product-document, design-season, proposal-product and evidence-subject links; no automatic entity merging.
- Job: tenant/document/version, idempotency key, retry time, attempt cap, lease owner/fence/expiry. Reuse reviewed #9/#11 machinery; publication must recheck lease and document revision transactionally.
- Audit/outbox: actor, action, target, timestamp, result; no source text, credentials or signed URLs in logs.

Implement these as additive migrations only after a schema diff against the integration baseline. Do not rewrite a migration already applied to a persistent environment. First increment is a pure policy module only: no schema/API wiring and no changed production behavior.

## Upload, read and failure design

1. Server validates session/current grants and reserves a server-generated document/version and upload session. IDs and object keys are never supplied as arbitrary client storage paths.
2. Stream into bounded staging storage, enforce a proposed pilot cap of 512 MiB, validate signature/type and compute SHA-256 incrementally. Cap is a design target, not current support. Limit one large upload per worker initially.
3. Write immutable private objects; use multipart for large S3 uploads with bounded part buffering. Register cleanup/reconciliation candidates before write attempts. An ambiguous write is UNCERTAIN, not absent.
4. Verify byte count/hash before marking STORED. Commit catalog state and job/outbox atomically where possible. Object storage and DB are not one transaction: reconcile interrupted reservations and orphan objects with durable records.
5. Generate/supply previews independently. A preview failure must not delete a valid original. PSD defaults to a designer-supplied preview; never parse huge PSDs synchronously in the request.
6. Recheck version/current policy on download, then stream through the authenticated server. Test timeouts, disconnects, retry and memory behavior; do not raise old 1MiB limits without changing Buffer-based paths.

HEAD returns false only for actual missing objects. Authorization/network/server failures surface as failures. A cleanup failure remains visible with retry metadata. Cleanup is limited to owned session keys, never bucket-wide deletion. No automatic business-record expiration until retention is decided.

## Operations and restore

Use an isolated development DB and storage prefix. No production credentials or real designs in GitHub/CI. Deployment remains gated on office resource checks, confirmed runtime revision, private S3 validation and restore evidence. Physical host/ports are not invented here.

A restore set includes a consistent catalog snapshot, referenced object versions/hashes and configuration version; secrets are restored separately. Prove restoration in a fresh isolated environment, then run access and hash tests. S3 alone is not a full system backup. RPO/RTO and retention await owner decision; do not label production-ready without them.

Record storage, requests, transfer, model calls, failure queue and operator time. Onyx/automatic ontology must not become always-on services without a resource and cost decision.

## Acceptance and delivery

- GPT: implementation, developer tests and evidence per commit.
- CODEX: separate review of exact head/base, adversarial tests and regression findings. Developer self-tests are not independent approval.
- Owner: pilot acceptance and deployment decision. Draft PRs stay unmerged until independent review findings and integration gates are resolved.
- PASS/FAIL/BLOCKED/NOT_RUN are distinct. Remote mocks never count as S3 success.
- Security negative tests must all pass; prices/claims need correct evidence or abstention. Generic retrieval success cannot waive security failures.

See TASKS.md for dependencies and CODEX_REVIEW.md for review instructions.

## References

- Repository PRs #8–#11 and #18, checked 2026-12-17.
- https://docs.onyx.app/security/architecture/access_controls
- https://docs.onyx.app/deployment/getting_started/resourcing
- https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html
- Private project PRD v2.0 and feasibility v1.0 remain the business evidence; they are not copied into this public repository.
