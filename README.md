# Instacertify CRM

Certification and compliance CRM for Instacertify Labs. Twenty (pinned to **v2.70.0**) is the CRM. This repo does not modify Twenty.

| Folder | What it is |
| --- | --- |
| `apps/twenty-app` | Twenty app (objects and screens). Phase 0 is the shell only. |
| `apps/hub` | NestJS service for integrations, the portal API, and jobs. |
| `apps/portal` | Customer pages. They will talk only to the Hub. |
| `packages/shared` | Shared brand tokens, money, status names and portal DTO stubs. |
| `docs/MASTER_INSTRUCTIONS.md` | The build steps. Do one step, then stop. |
| `infra` | Docker Compose for dev, staging and production. |
| `docs` | The build brief, decisions, runbook and API notes. |

Start here: [docs/RUNBOOK.md](docs/RUNBOOK.md).

Phase 0 is the foundation. Phase 1 does not start until the owner accepts Phase 0.
