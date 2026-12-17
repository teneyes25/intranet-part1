# Independent CODEX review contract

Review the exact PR head against its base; record both SHAs. Do not merge, deploy, modify production DBs, create cloud resources or upload business originals. Use synthetic data only. Report findings, severity, file/line, exploit/reproduction and test evidence. Distinguish developer tests from your independent execution. No finding is not proof of deployment readiness.

First increment scope: ARCHITECTURE.md, TASKS.md, pilot-policy.ts and standalone tests. Run:

```sh
node --experimental-strip-types --test tests/knowledge-pilot-policy.test.mjs
```

Developer runtime is Node 24.24.0. The command exercises a pure module; it is not Next.js integration, DB integration, full typecheck, e2e, S3 or restore validation. The project runtime is not upgraded by this PR.

Review adversarial cases independently: foreign tenant; inactive/unapproved staff; unknown/missing state; role label without grant; unreleased design visibility; manager cannot edit design bytes; approval cannot release; stale/historical version; draft superseding active version; revoked document; malformed context. Verify no production caller or migration was introduced. Assess whether model and lifecycle support later enforcement on metadata/relations/cache/preview paths.

Approval conditions: no unresolved critical/high access or data-loss findings, expected negative tests pass, and limitations are accurately stated. Subsequent integration still needs fresh DB grants, route authorization, CAS/lease concurrency, source versions and restore tests. A policy predicate alone does not enforce application security.

GitHub @codex review is requested separately. Request posted is not review completed; a bot response and exact-commit review evidence are needed to change status from REQUESTED to PASS/FAIL.
