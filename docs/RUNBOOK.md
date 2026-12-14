# How to run Instacertify CRM

The build steps are in `docs/MASTER_INSTRUCTIONS.md`. Step 1 is done. Step 2 starts only when you say to proceed.

This is the foundation: Twenty, the Hub, and an empty customer portal. You can log in as admin. There are no leads or quotes yet.

Times below are India time (IST, UTC+5:30) when a clock time is given. Backup folder names use UTC on purpose so they sort the same on every server.

## What you need

- Docker and Docker Compose on the machine that will run the CRM
- Node.js 24.5 or newer if you want to run the tests on your laptop
- A password you choose for the admin login. It never goes in git.

## First-time local start

From the project folder:

```bash
bash infra/scripts/init-env.sh
```

That creates `.env` and fills the database password, Twenty's encryption key, and the Hub vault key. It does not print them.

Open `.env` and set `SEED_ADMIN_PASSWORD` to a password only you know. Leave the email as `nikhil@instacertify.com` unless you want a different admin address.

Then:

```bash
docker compose -f infra/docker-compose.yml --env-file .env up --build -d
```

The first start downloads Twenty and can take several minutes. Twenty also builds the workspace in the background after the admin is created.

Check the Hub:

```bash
curl http://127.0.0.1:4000/health
```

You want `"status":"ok"`. The database and redis lines should also say `"ok"` once those containers are up.

Open the CRM at [http://localhost:3000](http://localhost:3000). Sign in with `nikhil@instacertify.com` and the password from `.env`.

If the login says the workspace is not ready, wait two minutes and try again. Do not run the seed a second time to "fix" a password. A second run will not change a password you already set.

The customer portal shell is at [http://localhost:3100](http://localhost:3100). It is a holding page. It does not show quotes.

## If you need to create the admin again

The seed runs as its own container named `seed-admin` during `up`. To run only that step:

```bash
docker compose -f infra/docker-compose.yml --env-file .env run --rm seed-admin
```

- New email: it creates the user and the Instacertify workspace.
- Same email, already in use: it stops and does not change the password.

## Staging on the VPS

1. Copy `infra/env/staging.env.example` to a file on the server that is not in git. Fill the database password, encryption key, admin password, and the real Cloudflare R2 values. Do not leave `replace_me` in the storage lines.
2. Use `COMPOSE_PROJECT_NAME=instacertify-staging` so staging data is not the dev data or the production data.
3. Put the Cloudflare origin certificate on the server and adapt `infra/caddy/Caddyfile.example`. SSL mode is Full (strict). See `infra/cloudflare.md`.
4. Run the same `docker compose` command with that env file.
5. Open `https://staging-crm.instacertify.com` and sign in.

Staging ports on the server are 3100 (CRM), 3101 (Hub) and 3102 (portal), bound to localhost only. Caddy is what the internet talks to.

This Phase 0 build was not deployed to a VPS from the coding environment. Docker is not available there, and the Hostinger server was not part of this task. After you deploy, the checks are: CRM login, Hub health, and a green CI run on the pull request.

## Tests

```bash
npm ci --prefix apps/hub
npm test --prefix apps/hub
npm run lint --prefix apps/hub
npm run typecheck --prefix apps/hub

npm ci --prefix apps/portal
npm test --prefix apps/portal
npm run build --prefix apps/portal

npm ci --prefix packages/shared
npm test --prefix packages/shared

cd apps/twenty-app
yarn install --immutable
yarn test:unit
```

The Twenty app's integration test needs a running Twenty. Phase 0 CI runs the unit test only.

## Backup

```bash
bash infra/scripts/backup-postgres.sh --dry-run
```

A real dump is `bash infra/scripts/backup-postgres.sh` from the project folder, with `.env` present. Keeping 30 daily and 12 monthly copies, and proving a restore, is Phase 7.

## What to try before you sign off Phase 0

1. Log in to the CRM as `nikhil@instacertify.com`.
2. Change your password in Twenty, then run the seed again. Your new password must still work. The script must not put the old one back.
3. Open `http://127.0.0.1:4000/health` and confirm `"status":"ok"`.
4. Open `http://127.0.0.1:3100` and confirm it is only the holding page.
5. Confirm CI on the pull request is green.

Reply that Phase 0 is accepted when those five are true. Phase 1 (customers and leads) waits for that.

## Installing the Instacertify app into Twenty

After you can log in, the app shell can be installed with the Twenty CLI (`twenty@2.70.0`):

```bash
cd apps/twenty-app
twenty auth login --url http://localhost:3000 --name dev --use
twenty app apply --create
```

That step needs your login. It is not required for the Hub health check. The app page will say that customer, lead and quote objects come later.
