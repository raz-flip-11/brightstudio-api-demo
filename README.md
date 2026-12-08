# Bright Studio API demo

A sample client app built on the Flipsnack API. A Cloudflare Worker (`worker/index.ts`) signs every request, so the API secret never reaches the browser.

## Demo account rules

Visitors without their own API keys share the demo Flipsnack account. The worker gives each page load its own private session:

- The library shows only the sample flipbooks listed in `BASE_COLLECTIONS` in `wrangler.jsonc`, plus that visitor's own uploads.
- Sample flipbooks are read-only. `collection.update` works only on the visitor's own uploads.
- `collection.sendEmail` and `collection.setPermissions` are simulated: the worker returns a sample response and sends nothing.
- Uploads are deleted when the tab closes or reloads. A cron job every 15 minutes deletes any upload older than 2 hours.
- Uploads, template creates and updates are limited to 10 per minute per IP (`WRITE_LIMITER`).

Visitors who enter their own API keys in Settings run every method for real against their own account. Their uploads are not deleted.

To add a sample flipbook, add its collection hash to `BASE_COLLECTIONS` and deploy.

## Sales: client demo links

`/sales` lets Flipsnack sales put a client's name, logo and colors on the demo and copy a link for the client. The branding lives only in the link (`?name=&logo=&brand=&sidebar=&accent=`, colors without `#`). Without parameters the demo shows Bright Studio.

Logos are stored in KV (`logo:<id>`) and served from `/api/logo/<id>`. Uploads need a Cloudflare Access sign-in with an `@flipsnack.com` email; the worker checks the signed token (`ACCESS_TEAM_DOMAIN`, `ACCESS_AUD` in `wrangler.jsonc` vars). Unset = uploads refused. Local: `wrangler dev --var DEV_BYPASS_EMAIL:you@flipsnack.com`.

Access setup (Foundation account, Zero Trust > Access > Applications > Add > Self-hosted): paths `brightstudio-api-demo.flipsnack-foundation.workers.dev/sales` and `/api/sales`, policy Allow, emails ending in `@flipsnack.com`. Then put the team domain and the app's AUD tag in the vars and deploy.

## Create from template

`collection.createFromTemplate` needs generator template hashes from the demo account. Add them to `src/data/templates.ts`. The "Create from a template" panel stays hidden while that list is empty.

## Run locally

```bash
npm install
```

Create `.dev.vars` with the demo account's credentials:

```
FLIPSNACK_API_KEY=...
FLIPSNACK_API_SECRET=...
```

Start the Worker:

```bash
npm run dev:api
```

Start the frontend in a second terminal:

```bash
npm run dev:web
```

With the Worker running, check the access rules:

```bash
npm run check:access
```

## Deploy

```bash
npm run deploy
```

## Embedded iframe support

The app posts `flipsnack-playground-height` messages to the parent window so the iframe embed snippet can auto-resize.
