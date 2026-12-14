# Decisions

Recorded 14 December 2026 (IST). Phase 0 only. Later phases add their own entries.

## D001 — Twenty version

Checked on 14 December 2026:

- Newest published GitHub Release that is not a draft and not a pre-release: [`twenty/v2.70.0`](https://github.com/twentyhq/twenty/releases/tag/twenty/v2.70.0), published 7 December 2026, 9:58 PM IST.
- npm package `twenty` at that time: `2.70.0`.
- Docker image used by the release: `twentycrm/twenty:v2.70.0`.
- A git tag `twenty/v2.71.0` exists and Docker Hub `latest` currently points at the same image as `v2.71.0`. There is no GitHub Release for v2.71.0. The tag's own commit says that tag had a failed upgrade and was meant to be deleted and cut again.

**Decision:** Pin the CRM to Twenty **v2.70.0**. The compose file uses `twentycrm/twenty:v2.70.0`. The Twenty app was created with CLI `twenty@2.70.0`, and `twenty-sdk`, `twenty-client-sdk` and `twenty-ui` are `2.70.0`. Do not use `latest` or `main`.

**Why the Twenty source is not copied into this repo:** The brief forbids edits inside Twenty's own packages. Twenty's current self-host guide runs the Docker image. Keeping the source out of this repo means nobody can edit it by accident. An upgrade is a tag change in `infra/docker-compose.yml` plus a new entry in this file, after you agree.

Docs read before this pin: [Docker Compose](https://docs.twenty.com/developers/self-host/capabilities/docker-compose) and [App quick start](https://docs.twenty.com/developers/extend/apps/getting-started/quick-start). `create-twenty-app` is retired. The command is `twenty app init`.

## D002 — One Postgres server, two databases

Postgres 16, the same major version as the v2.70.0 compose file. Twenty uses the database named `default`. The Hub uses a separate database named `hub`, schema `hub`. The Hub does not write into Twenty's database. Hub schema changes are SQL files in `apps/hub/migrations`. Step 4 moves new tables to Prisma migrations.

## D003 — Redis

Redis 8, as in the v2.70.0 compose file. Append-only persistence is turned on so later Hub jobs are not wiped by a restart. Hub queues will use the prefix `instacertify-hub`. Phase 0 does not run jobs.

## D004 — Admin account

The seed calls Twenty's public metadata API, `POST /metadata`. In v2.70 that is the sign-up path. `POST /graphql` rejects those calls when nobody is logged in (Twenty issue 30915).

From the v2.70 server source:

1. `checkUserExists`.
2. If that email already has a workspace, stop. The password is not sent to any update.
3. If the email is new, `signUp` then `signUpInNewWorkspace` with the name `Instacertify`. The first user is Twenty's server admin (`canAccessFullAdminPanel`). The workspace creator receives Twenty's Admin role when the worker finishes creating the workspace.
4. If the email exists but has no workspace, the script signs in with the password from `.env` only to finish the workspace. If that sign-in fails, it stops and leaves the password as it is.

The script refuses the example password `change-me`.

Email verification is left off (`IS_EMAIL_VERIFICATION_REQUIRED=false`) so you can log in without a mail server in Phase 0.

## D005 — File storage

MinIO's community Docker images are no longer published (source-only since late 2025, and the old public images were removed from Docker Hub and quay.io). Phase 0 dev therefore uses Twenty's local disk, which is the official compose default and stays inside the Docker volume.

Staging and production examples expect a private S3-compatible bucket (Cloudflare R2, or a MinIO image you build or license yourself). Each environment has its own bucket name in its env file. Do not start staging with the `replace_me` storage values.

## D006 — Logo and colours

The owner supplied the wordmark and the round mark on 14 December 2026, and later the same day replaced both files with the final artwork. The customer portal shows the wordmark, and the browser icon is the round mark (`apps/portal/app/icon.png`).

Colours sampled from the replacement wordmark are still blue `#065175` and orange `#EC691F`. Twenty's own screens are not restyled.

## D008 — Master instructions and folder names

On 14 December 2026 the owner supplied `docs/MASTER_INSTRUCTIONS.md`. That file is the source of truth for the build steps. The earlier brief stays in the repo as history.

The apps were renamed to the names in that file: `apps/twenty-app`, `apps/hub`, `apps/portal`. `packages/shared` holds the Step 1 stubs. Twenty is still the pinned image `twentycrm/twenty:v2.70.0`. `create-twenty-app` is retired in that release, so the app was created with `twenty app init` (recorded in D001).

Dev compose is still one file, `infra/docker-compose.yml`, until Step 2 splits it. Community MinIO images are still not used (D005). Step 2 will not add MinIO unless you say to use a private image.

The example admin password stays `change-me` so the seed can refuse an unfilled file. Part G shows that line blank. Both a blank password and `change-me` are refused.

## D007 — What Phase 0 does not include

No custom CRM objects, no lead ingest, no Zoho, no quotes, no customer quote page. Those are later steps in `docs/MASTER_INSTRUCTIONS.md`. Step 2 does not start until you say to proceed.

## D009 — Operating model taken from the live desk

On 14 December 2026 the live desk at `https://next.instacertify.com/desk/instacertify-home` was read. `docs/OPERATING_MODEL.md` is the shape for leads, laboratories, testing, the quotation library, and the quotation print.

The old desk is not modified. Its login is not stored in this repo. Trial laboratory rows and the duplicate OHM row are not copied. Lead status becomes the single pipeline list. Quotation headings live on the template unless a quote overrides one. One print layout replaces the three Jinja formats, using the same section wording. Customer passwords are not stored on the company.

Steps 6, 7, 9, 11, 18, 19, and 20 follow that file. Those steps are not started by this decision.
