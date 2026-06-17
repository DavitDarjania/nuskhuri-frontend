import { ChangeEvent, useState } from "react";
import { runQuickOcr } from "../lib/api";
import type { TempOcrResponse } from "../types/api";
import { PostprocessPanel } from "./PostprocessPanel";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/tiff"];

type QuickOcrPanelProps = {
  maxUploadMb?: number;
};

export function QuickOcrPanel({ maxUploadMb }: QuickOcrPanelProps) {
  const [result, setResult] = useState<TempOcrResponse | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageMode, setImageMode] = useState<"page" | "debug">("debug");

  async function handleFile(file: File) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Upload JPEG, PNG, WebP, or TIFF.");
      return;
    }
    if (maxUploadMb && file.size > maxUploadMb * 1024 * 1024) {
      setError(`Upload is too large. Maximum size is ${maxUploadMb} MB.`);
      return;
    }

    setProcessing(true);
    setError(null);
    setResult(null);
    try {
      const response = await runQuickOcr(file);
      setResult(response);
      setImageMode(response.debug_image_b64 ? "debug" : "page");
    } catch (err) {
      setError(err instanceof Error ? err.message : "OCR failed");
    } finally {
      setProcessing(false);
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) handleFile(file);
  }

  const visibleImage =
    result && imageMode === "debug" && result.debug_image_b64 ? result.debug_image_b64 : result?.page_image_b64;

  return (
    <section className="quick-ocr">
      <div className="section-head">
        <div>
          <p className="eyebrow">Temporary OCR</p>
          <h2>Run OCR without saving</h2>
        </div>
        <label className="file-button">
          <input type="file" accept={ACCEPTED_TYPES.join(",")} onChange={handleChange} disabled={processing} />
          {processing ? "Processing..." : "Choose image"}
        </label>
      </div>

      {error && <p className="form-error">{error}</p>}
      {maxUploadMb && !error && <p className="muted">Maximum upload size: {maxUploadMb} MB</p>}

      {result && (
        <>
          <div className="quick-grid">
            <div className="quick-image">
              <div className="segmented compact">
                <button type="button" className={imageMode === "page" ? "active" : ""} onClick={() => setImageMode("page")}>
                  Page
                </button>
                <button
                  type="button"
                  className={imageMode === "debug" ? "active" : ""}
                  disabled={!result.debug_image_b64}
                  onClick={() => setImageMode("debug")}
                >
                  Detection
                </button>
              </div>
              {visibleImage && <img src={visibleImage} alt="Quick OCR result" />}
            </div>

            <div className="quick-lines">
              {result.lines.map((line) => (
                <article key={line.id} className="quick-line">
                  <img src={line.image_b64} alt={`Line ${line.line}`} />
                  <div>
                    <strong>
                      C{line.col} · L{line.line} · {Math.round(line.conf * 100)}%
                    </strong>
                    <p className="nuskhuri-text">{line.nuskhuri}</p>
                    <p className="mkhedruli-text">{line.mkhedruli}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <PostprocessPanel postprocess={result.postprocess} />
        </>
      )}

      {!result && !processing && (
        <div className="empty-state">
          <strong>No temporary OCR result</strong>
          <span>Use this mode for testing images without saving them to a document.</span>
        </div>
      )}
    </section>
  );
}
