# Cloudflare notes for the Hostinger VPS

Use Cloudflare in front of the VPS. SSL mode is **Full (strict)**. The origin needs a Cloudflare origin certificate, not a self-signed certificate.

Hostnames:

| Hostname | Service | Port on the VPS |
| --- | --- | --- |
| crm.instacertify.com | Twenty | 127.0.0.1:3000 |
| hub.instacertify.com | Hub | 127.0.0.1:3001 |
| portal.instacertify.com | Customer portal | 127.0.0.1:3002 |
| track.instacertify.com | Reserved for sample QR pages in Phase 5 | not routed yet |
| staging-crm.instacertify.com | Twenty (staging) | 127.0.0.1:3100 |
| staging-hub.instacertify.com | Hub (staging) | 127.0.0.1:3101 |
| staging-portal.instacertify.com | Portal (staging) | 127.0.0.1:3102 |

The example Caddyfile is `infra/caddy/Caddyfile.example`. Put the origin certificate and key on the server, outside the git repo.

Do not open Postgres or Redis to the internet. The compose file binds the web ports to 127.0.0.1 only.

Dev, staging and production each get their own `.env`, database volume, Redis volume and storage bucket. Use a Zoho sandbox on dev and staging. Production Zoho is not connected in Phase 0.
