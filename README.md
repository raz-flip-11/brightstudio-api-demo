# Bright Studio API demo

Updated version:
- uses a yellow and blue brand theme with a rising-sun logo
- removes the ready tag from the publication list
- opens the preview when clicking the grid item itself
- adds a real analytics page powered by `user.getStats`
- adds a safer mock API configuration area in Settings
- keeps delete support only for demo-uploaded flipbooks
- uses a KV binding named `flipbooks` for temporary upload tracking

## KV binding

This build expects a KV binding named `flipbooks`.

## Auto-delete window

Temporary uploads are currently set to auto-delete after 24 hours.

## Run locally

```bash
npm install
cp .dev.vars.example .dev.vars
npx wrangler types
```

Add your Flipsnack API key and secret to `.dev.vars`

Start the Worker:
```bash
npm run dev:api
```

Start the frontend in a second terminal:
```bash
npm run dev:web
```


## Embedded iframe support

This build posts `flipsnack-playground-height` messages to the parent window so the provided iframe embed snippet can auto-resize.
