# Nuskhuri OCR Frontend Integration Guide

This document is for building a separate frontend app that talks to the Nuskhuri OCR backend.

## Backend Summary

The backend is an API-only Flask service. It accepts manuscript images, extracts text-line crops, runs OCR on each line, converts Nuskhuri text to Mkhedruli, and can save OCR results into an authenticated user library.

Default local backend URL:

```text
http://localhost:5001
```

Main endpoints:

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/` | Small service info response |
| `GET` | `/api/health` | Check backend/model status |
| `POST` | `/api/ocr` | Temporary upload image and run OCR without saving |
| `POST` | `/api/auth/register` | Register user |
| `POST` | `/api/auth/login` | Login user |
| `GET` | `/api/documents` | List saved library documents |

## Running The Backend

From the backend folder:

```bash
cd "Ilia Final Backend"
python3 -m pip install -r requirements.txt
python3 server.py
```

Production-style run:

```bash
gunicorn --bind 0.0.0.0:5001 --workers 1 --threads 4 --timeout 180 wsgi:app
```

Use one worker at first because each worker loads its own copy of the OCR model.

## Environment Variables

The frontend usually only cares about `PORT` and `CORS_ORIGINS`.

| Variable | Default | Frontend relevance |
|----------|---------|--------------------|
| `HOST` | `0.0.0.0` | Backend bind host |
| `PORT` | `5001` | Backend port |
| `CORS_ORIGINS` | `*` | Allowed frontend origins |
| `MAX_UPLOAD_MB` | `25` | Maximum upload size |
| `OCR_BATCH_SIZE` | `16` | Backend OCR line batch size |
| `MODEL_PATH` | bundled `.keras` file | Usually do not change |
| `VOCAB_PATH` | bundled `.json` file | Usually do not change |
| `DATABASE_URL` | `sqlite:///storage/nuskhuri.db` | Local/prod database |
| `JWT_SECRET_KEY` | placeholder | Must be strong in production |
| `STORAGE_DIR` | `storage` | Saved image/file root |

For a local frontend on `http://localhost:3000`, you can run:

```bash
CORS_ORIGINS=http://localhost:3000 python3 server.py
```

For multiple local frontend ports:

```bash
CORS_ORIGINS=http://localhost:3000,http://localhost:5173 python3 server.py
```

## Frontend Environment

In your separate frontend folder, define the backend base URL.

For Next.js:

```bash
NEXT_PUBLIC_OCR_API_URL=http://localhost:5001
```

For Vite:

```bash
VITE_OCR_API_URL=http://localhost:5001
```

Suggested frontend helper:

```ts
export const OCR_API_URL =
  process.env.NEXT_PUBLIC_OCR_API_URL ||
  import.meta.env?.VITE_OCR_API_URL ||
  "http://localhost:5001";
```

If you use Next.js, do not include the `import.meta.env` line unless your build setup supports it. Use the version that matches your framework.

## Authentication

Register:

```ts
const response = await fetch(`${OCR_API_URL}/api/auth/register`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ email, password }),
});
const payload = await response.json();
localStorage.setItem("access_token", payload.access_token);
```

Login uses the same body at `/api/auth/login`.

Authenticated library requests must include:

```ts
headers: {
  Authorization: `Bearer ${accessToken}`,
}
```

Current user:

```http
GET /api/auth/me
Authorization: Bearer <token>
```

Delete current account:

```http
DELETE /api/auth/me
Authorization: Bearer <token>
```

This deletes the user, all owned documents/pages/lines, and stored OCR image files. On success, clear the local access token and redirect to register/login.

## Health Check

Use this endpoint when the frontend opens, before allowing uploads.

```http
GET /api/health
```

Example response:

```json
{
  "ok": true,
  "num_classes": 42,
  "num_vocab": 41,
  "model_height": 64,
  "blank_idx": 41,
  "ocr_batch_size": 16,
  "max_upload_mb": 25
}
```

TypeScript type:

```ts
export type HealthResponse = {
  ok: true;
  num_classes: number;
  num_vocab: number;
  model_height: number;
  blank_idx: number;
  ocr_batch_size: number;
  max_upload_mb: number;
};
```

Fetch helper:

```ts
export async function getHealth(apiUrl: string): Promise<HealthResponse> {
  const response = await fetch(`${apiUrl}/api/health`);
  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }
  return response.json();
}
```

## OCR Upload Request

Endpoint:

```http
POST /api/ocr
Content-Type: multipart/form-data
```

Form field:

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `image` | `File` | Yes | Manuscript page image |

Supported input formats depend on OpenCV, but use these in the frontend:

```text
image/jpeg
image/png
image/webp
image/tiff
```

Frontend file input:

```tsx
<input
  type="file"
  accept="image/jpeg,image/png,image/webp,image/tiff"
  onChange={(event) => {
    const file = event.target.files?.[0];
    if (file) {
      runOcr(file);
    }
  }}
/>
```

Upload helper:

```ts
export async function runOcr(apiUrl: string, file: File): Promise<OcrResponse> {
  const formData = new FormData();
  formData.append("image", file);

  const response = await fetch(`${apiUrl}/api/ocr`, {
    method: "POST",
    body: formData,
  });

  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error || `OCR failed: ${response.status}`);
  }

  return payload;
}
```

Do not manually set the `Content-Type` header for this request. The browser must set the multipart boundary itself.

## OCR Response Shape

Example:

```json
{
  "ok": true,
  "lines": [
    {
      "id": 0,
      "col": 1,
      "line": 1,
      "image_b64": "data:image/png;base64,...",
      "nuskhuri": "ⴋⴀⴐⴍⴀⴋⴑ",
      "raw_nuskhuri": "ⴋⴀⴐⴍⴀⴋⴑ",
      "mkhedruli": "მაროამს",
      "conf": 0.823,
      "origH": 52,
      "tokens": [
        {
          "text": "ⴋⴀⴐⴍⴀⴋⴑ",
          "mkhedruli": "მაროამს",
          "in_lexicon": false
        }
      ],
      "bbox": {
        "top": 120,
        "bottom": 174,
        "left": 48,
        "right": 612
      }
    }
  ],
  "page_image_b64": "data:image/jpeg;base64,...",
  "debug_image_b64": "data:image/jpeg;base64,...",
  "parchment": {
    "top": 18,
    "left": 22,
    "bottom": 2980,
    "right": 2140
  },
  "columns": [
    { "left": 48, "right": 1020 },
    { "left": 1100, "right": 2098 }
  ],
  "postprocess": {
    "enabled": true,
    "nuskhuri": "ⴋⴀⴐⴍⴀⴋⴑ",
    "mkhedruli": "მაროამს",
    "report": []
  },
  "image_dims": {
    "width": 2160,
    "height": 3000
  },
  "elapsed_ms": 2340
}
```

TypeScript types:

```ts
export type BoundingBox = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

export type OcrLine = {
  id: number;
  col: number;
  line: number;
  image_b64: string;
  nuskhuri: string;
  raw_nuskhuri: string;
  mkhedruli: string;
  conf: number;
  origH: number;
  tokens: Array<{
    text: string;
    mkhedruli?: string;
    in_lexicon?: boolean;
    abbreviation?: boolean;
  }>;
  bbox: BoundingBox;
};

export type PostprocessReportEntry = {
  token: string;
  token_mkhedruli: string;
  line_number: number;
  position: number;
  in_lexicon: false;
  suggestions: Array<{
    match: string;
    mkhedruli: string;
    distance: number;
    frequency: number;
  }>;
  auto_corrected: boolean;
  corrected_to: string | null;
  corrected_to_mkhedruli: string | null;
};

export type OcrResponse = {
  ok: true;
  lines: OcrLine[];
  page_image_b64: string;
  debug_image_b64: string | null;
  parchment: BoundingBox;
  columns: Array<{
    left: number;
    right: number;
  }>;
  postprocess: {
    enabled: boolean;
    nuskhuri: string;
    mkhedruli: string;
    report: PostprocessReportEntry[];
  };
  image_dims: {
    width: number;
    height: number;
  };
  elapsed_ms: number;
};

export type OcrErrorResponse = {
  ok: false;
  error: string;
};
```

## Error Responses

All backend errors use this shape:

```json
{
  "ok": false,
  "error": "message here"
}
```

Common statuses:

| Status | Meaning | Frontend behavior |
|--------|---------|-------------------|
| `400` | Missing, empty, or unreadable image | Show validation error |
| `404` | Wrong endpoint | Check frontend API URL/path |
| `413` | File exceeds `MAX_UPLOAD_MB` | Ask user to upload smaller image |
| `500` | Line extraction failed | Show retry/error state |

Example frontend handling:

```ts
try {
  const result = await runOcr(OCR_API_URL, file);
  setOcrResult(result);
} catch (error) {
  setError(error instanceof Error ? error.message : "OCR failed");
}
```

## Suggested UI Structure

Build the actual OCR workspace as the first screen. You do not need a marketing landing page.

Good layout:

```text
Top bar
  App name, backend status, upload button

Main area
  Left: page/debug image viewer
  Right: OCR line table

Line table
  Thumbnail
  Column/line number
  Nuskhuri text
  Mkhedruli text
  Confidence

Footer/status strip
  Elapsed time, number of lines, image dimensions
```

Useful states:

| State | What to show |
|-------|--------------|
| Backend offline | Disabled upload, retry health check |
| Ready | Upload/drop area |
| Uploading | Progress or spinner |
| Processing | Keep image preview visible, show OCR in progress |
| Success | Page image, debug overlay, line results |
| Error | Clear error message and retry action |

## Rendering Images

The backend returns image data URLs. Use them directly:

```tsx
<img src={result.page_image_b64} alt="Uploaded manuscript page" />
```

Line crop:

```tsx
<img src={line.image_b64} alt={`Column ${line.col}, line ${line.line}`} />
```

Debug image:

```tsx
{result.debug_image_b64 && (
  <img src={result.debug_image_b64} alt="Detected OCR line boxes" />
)}
```

The debug image has line boxes drawn by the backend. It is useful for visual QA.

## Confidence Display

`conf` is a number from `0` to `1`.

Suggested display:

```ts
export function formatConfidence(conf: number): string {
  return `${Math.round(conf * 100)}%`;
}
```

Suggested color thresholds:

| Confidence | UI meaning |
|------------|------------|
| `>= 0.80` | Good |
| `0.60 - 0.79` | Needs review |
| `< 0.60` | Low confidence |

Do not hide low-confidence lines. Show them clearly so the user can correct them.

## Nuskhuri Font Notes

The backend does not need a Nuskhuri font, but the frontend/browser may need one to display Nuskhuri glyphs correctly.

If Nuskhuri text appears as boxes, install or load a font with Georgian Supplement support.

Good font options:

| Font | Use |
|------|-----|
| Noto Sans Georgian | Clean UI text |
| Noto Serif Georgian | More manuscript-like display |

Suggested CSS:

```css
.nuskhuri-text {
  font-family: "Noto Serif Georgian", "Noto Sans Georgian", serif;
  font-size: 1.15rem;
  line-height: 1.7;
}

.mkhedruli-text {
  font-family: "Noto Sans Georgian", system-ui, sans-serif;
  font-size: 1rem;
  line-height: 1.6;
}
```

## Minimal React Example

```tsx
import { useEffect, useState } from "react";

const OCR_API_URL = process.env.NEXT_PUBLIC_OCR_API_URL || "http://localhost:5001";

type OcrLine = {
  id: number;
  col: number;
  line: number;
  image_b64: string;
  nuskhuri: string;
  mkhedruli: string;
  conf: number;
};

type OcrResponse = {
  ok: true;
  lines: OcrLine[];
  page_image_b64: string;
  debug_image_b64: string | null;
  elapsed_ms: number;
};

export default function OcrApp() {
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OcrResponse | null>(null);

  useEffect(() => {
    fetch(`${OCR_API_URL}/api/health`)
      .then((response) => {
        if (!response.ok) throw new Error("Backend is not ready");
        setReady(true);
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleFile(file: File) {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("image", file);

      const response = await fetch(`${OCR_API_URL}/api/ocr`, {
        method: "POST",
        body: formData,
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error || "OCR failed");
      }

      setResult(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <header>
        <strong>Nuskhuri OCR</strong>
        <span>{ready ? "Backend ready" : "Checking backend"}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/tiff"
          disabled={!ready || loading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
      </header>

      {error && <p role="alert">{error}</p>}
      {loading && <p>Processing image...</p>}

      {result && (
        <section>
          <img src={result.debug_image_b64 || result.page_image_b64} alt="OCR result" />

          <table>
            <thead>
              <tr>
                <th>Line</th>
                <th>Crop</th>
                <th>Nuskhuri</th>
                <th>Mkhedruli</th>
                <th>Confidence</th>
              </tr>
            </thead>
            <tbody>
              {result.lines.map((line) => (
                <tr key={line.id}>
                  <td>
                    c{line.col} l{line.line}
                  </td>
                  <td>
                    <img src={line.image_b64} alt={`Line ${line.id}`} />
                  </td>
                  <td className="nuskhuri-text">{line.nuskhuri}</td>
                  <td className="mkhedruli-text">{line.mkhedruli}</td>
                  <td>{Math.round(line.conf * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
```

## Saved Library API

Create a document:

```ts
await fetch(`${OCR_API_URL}/api/documents`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${accessToken}`,
  },
  body: JSON.stringify({ title: "My Manuscript" }),
});
```

For one user, document titles are unique after trimming whitespace and ignoring case. Creating or renaming to a duplicate title returns `409` with `document title already exists`.

Run OCR and save it to a document:

```ts
const formData = new FormData();
formData.append("image", file);

await fetch(`${OCR_API_URL}/api/documents/${documentId}/pages/ocr`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${accessToken}`,
  },
  body: formData,
});
```

Edit a saved OCR line:

```ts
await fetch(`${OCR_API_URL}/api/lines/${lineId}`, {
  method: "PATCH",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${accessToken}`,
  },
  body: JSON.stringify({
    edited_nuskhuri: "ⴋⴀⴑ",
  }),
});
```

Useful saved-library endpoints:

| Method | Path |
|--------|------|
| `GET` | `/api/documents` |
| `POST` | `/api/documents` |
| `GET` | `/api/documents/:id` |
| `PATCH` | `/api/documents/:id` |
| `DELETE` | `/api/documents/:id` |
| `POST` | `/api/documents/:id/pages/ocr` |
| `GET` | `/api/pages/:id` |
| `DELETE` | `/api/pages/:id` |
| `PATCH` | `/api/lines/:id` |
| `GET` | `/api/pages/:id/export.txt` |
| `GET` | `/api/pages/:id/export.json` |
| `GET` | `/api/files/:storagePath` |

Saved page and line objects return relative storage paths. Fetch those images with an authenticated request to `/api/files/<path>`.

Saved page objects include the same post-processing shape used by temporary OCR:

```ts
postprocess: {
  enabled: boolean;
  nuskhuri: string;
  mkhedruli: string;
  report: PostprocessReportEntry[];
}
```

## Recommended Frontend Features

Start with these:

1. Backend health indicator.
2. Drag-and-drop or file upload.
3. Local image preview before upload.
4. Processing/loading state.
5. Debug image viewer.
6. OCR line table with crops.
7. Copy buttons for Nuskhuri, Mkhedruli, and full transcription.
8. Confidence badges.
9. Error messages for large/invalid files.

Nice later upgrades:

1. Toggle between original page and debug image.
2. Click table row to highlight its bounding box.
3. Editable correction fields.
4. Export `.txt`, `.csv`, or `.json`.
5. Save corrected transcription locally.

## Important Integration Notes

- Send the image as multipart field `image`.
- Do not set `Content-Type` manually when using `FormData`.
- Expect the OCR request to take seconds, especially on CPU.
- The response can be large because it includes page image, debug image, and line crop data URLs.
- Use `MAX_UPLOAD_MB` from `/api/health` to validate file size before upload.
- If frontend and backend are on different origins, set `CORS_ORIGINS`.
- Use the `debug_image_b64` result to help users trust line detection.
