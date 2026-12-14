# Instacertify CRM

Certification and compliance CRM for Instacertify Labs. Twenty (pinned to **v2.70.0**) is the CRM. This repo does not modify Twenty.

| Folder | What it is |
| --- | --- |
| `apps/instacertify-twenty-app` | Twenty app (objects and screens). Phase 0 is the shell only. |
| `apps/instacertify-hub` | NestJS service for integrations, the portal API, and jobs. |
| `apps/customer-portal` | Customer pages. They will talk only to the Hub. |
| `infra` | Docker Compose for dev, staging and production. |
| `docs` | The build brief, decisions, runbook and API notes. |

Start here: [docs/RUNBOOK.md](docs/RUNBOOK.md).

Phase 0 is the foundation. Phase 1 does not start until the owner accepts Phase 0.
