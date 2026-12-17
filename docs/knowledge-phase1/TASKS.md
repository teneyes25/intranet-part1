# Phase 1 delivery tasks

2026-12-17. GPT implements; CODEX independently reviews the exact commit. Issue status does not imply deployed behavior. No automatic merge or production deployment.

| Order | Issue | Dependency | Deliverable / acceptance | Current status |
|---|---|---|---|---|
| 1 | [K1-01 #19](https://github.com/teneyes25/intranet-part1/issues/19) | None | Architecture, boundaries, delivery gates | Draft prepared |
| 2 | [K1-02 #20](https://github.com/teneyes25/intranet-part1/issues/20) | #19 | Explicit access/release policy; negative tests | Pure module implemented; API integration NOT_RUN |
| 3 | [K1-03 #21](https://github.com/teneyes25/intranet-part1/issues/21) | #20 | Integrate reviewed Knowledge chain with current intranet; additive DB migration; real session/grants tests | Pending |
| 4 | [K1-04 #22](https://github.com/teneyes25/intranet-part1/issues/22) | #21 | Bounded streaming, private download, uncertainty reconciliation, large-file proof | Pending |
| 5 | [K1-05 #23](https://github.com/teneyes25/intranet-part1/issues/23) | #21, #22 | Catalog/review UI, metadata search, supplied previews, reviewed relationships | Pending |
| 6 | [K1-06 #24](https://github.com/teneyes25/intranet-part1/issues/24) | #22, #23 | Restore, four-user pilot, net time measurement; optional common-document RAG | Pending |

Use canonical issue URLs if a renderer does not resolve relative issue links: https://github.com/teneyes25/intranet-part1/issues.

Work starts from main 819652c, not from the old draft chain, to avoid accidentally merging unrelated historical application changes. #21 must compare/reuse the existing implementation rather than recreating it blindly. Until integration is reviewed, the new policy has no live caller.

Each PR records base/head SHA, linked issue, changed behavior, tests with environment, NOT_RUN items, rollback, independent review result and residual risks. Do not close an issue solely because a pure module test passes. K1-02 includes later API enforcement and remains open.

Pilot prerequisites: current office runtime/resource evidence; approved staff assignments; authoritative sample data; private test S3 configuration; backup owner and restore objectives. These block corresponding acceptance/deployment, not isolated policy development.
