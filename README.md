# Nuskhuri OCR Frontend

Production frontend for the Nuskhuri OCR system. The app connects to the Flask OCR backend for authentication, document storage, OCR uploads, line editing, protected image rendering, post-processing review, and exports.

## Requirements

- Node.js 20 or newer
- npm
- A running Nuskhuri OCR backend

## Environment

Create a local `.env` file:

```bash
cp .env.example .env
```

For local development:

```bash
VITE_OCR_API_URL=http://localhost:5001
```

For production, point this to the public backend origin:

```bash
VITE_OCR_API_URL=https://api.your-domain.com
```

Do not include a trailing slash.

## Local Startup

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

The app opens on:

```text
http://localhost:5173
```

The backend must allow this origin in `CORS_ORIGINS`:

```text
http://localhost:5173
```

## Production Build

Build static assets:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

The deployable output is:

```text
dist/
```

Deploy `dist/` to a static host such as Nginx, Cloudflare Pages, Netlify, Vercel static output, or any CDN/static hosting provider.

## Domain Deployment

Recommended production layout:

```text
https://your-domain.com        frontend
https://api.your-domain.com    backend
```

Frontend production env:

```bash
VITE_OCR_API_URL=https://api.your-domain.com
```

Backend production CORS should include the frontend domain:

```bash
CORS_ORIGINS=https://your-domain.com
```

If you also need local testing against production-like backend settings:

```bash
CORS_ORIGINS=https://your-domain.com,http://localhost:5173
```

## Static Server Routing

This is a single-page React app. Configure the static server to fall back to `index.html` for client routes such as:

```text
/login
/register
/app
/documents/1
/pages/1
```

Example Nginx frontend config:

```nginx
server {
  server_name your-domain.com;
  root /var/www/nuskhuri-frontend/dist;
  index index.html;

  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

## Backend Connectivity Checklist

- `GET /api/health` responds from `VITE_OCR_API_URL`
- Frontend domain is listed in backend `CORS_ORIGINS`
- Backend supports `Authorization: Bearer <token>`
- Protected files are available through `GET /api/files/<path>`
- Upload limit in backend `MAX_UPLOAD_MB` matches expected production size
- Saved page responses include `postprocess.report` for new OCR pages

## Verification Flow

After deployment:

1. Open the frontend domain.
2. Register a user.
3. Log in.
4. Create a document.
5. Upload a manuscript page.
6. Open the saved page.
7. Edit one OCR line and save it.
8. Refresh and confirm the edit persists.
9. Export TXT, JSON, and Georgian text.
10. Delete a page, delete a document, and confirm account deletion only in a test account.
