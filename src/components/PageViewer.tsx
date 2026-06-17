import { CSSProperties, useState } from "react";
import type { PageDetail, OcrLineSaved } from "../types/api";
import { ExportButtons } from "./ExportButtons";
import { LineEditor } from "./LineEditor";
import { PostprocessPanel } from "./PostprocessPanel";
import { ProtectedImage } from "./ProtectedImage";

type PageViewerProps = {
  token: string;
  page: PageDetail;
  pageNumber: number | null;
  onPageChange: (page: PageDetail) => void;
  onDeletePage: (page: PageDetail) => void;
  deletingPage: boolean;
  onUnauthorized: () => void;
};

export function PageViewer({ token, page, pageNumber, onPageChange, onDeletePage, deletingPage, onUnauthorized }: PageViewerProps) {
  const [imageMode, setImageMode] = useState<"translated" | "original" | "debug">("debug");
  const [viewerTab, setViewerTab] = useState<"manuscript" | "corrections">("manuscript");
  const imagePath = imageMode === "debug" && page.debug_image_path ? page.debug_image_path : page.original_image_path;

  function handleLineUpdated(line: OcrLineSaved) {
    onPageChange({
      ...page,
      lines: page.lines.map((item) => (item.id === line.id ? line : item)),
    });
  }

  function getLineBoxStyle(line: OcrLineSaved): CSSProperties {
    const boxHeight = Math.max(line.bbox.bottom - line.bbox.top, 1);
    const scaledFontSize = Math.max(7, Math.min(18, boxHeight * 0.26));

    return {
      left: `${(line.bbox.left / page.width) * 100}%`,
      top: `${(line.bbox.top / page.height) * 100}%`,
      width: `${((line.bbox.right - line.bbox.left) / page.width) * 100}%`,
      height: `${(boxHeight / page.height) * 100}%`,
      fontSize: `${scaledFontSize}px`,
    };
  }

  return (
    <section className="page-viewer">
      <div className="viewer-main">
        <div className="viewer-toolbar">
          <div>
            <p className="eyebrow">Page {pageNumber ?? page.id}</p>
            <h2>{page.line_count} saved OCR lines</h2>
          </div>
          <div className="viewer-actions">
            <div className="segmented compact">
              <button
                type="button"
                className={viewerTab === "manuscript" ? "active" : ""}
                onClick={() => setViewerTab("manuscript")}
              >
                Manuscript
              </button>
              <button
                type="button"
                className={viewerTab === "corrections" ? "active" : ""}
                onClick={() => setViewerTab("corrections")}
              >
                Corrections
              </button>
            </div>
            {viewerTab === "manuscript" && (
              <div className="segmented compact">
              <button
                type="button"
                className={imageMode === "translated" ? "active" : ""}
                onClick={() => setImageMode("translated")}
              >
                Translated
              </button>
              <button
                type="button"
                className={imageMode === "original" ? "active" : ""}
                onClick={() => setImageMode("original")}
              >
                Original
              </button>
              <button
                type="button"
                className={imageMode === "debug" ? "active" : ""}
                disabled={!page.debug_image_path}
                onClick={() => setImageMode("debug")}
              >
                Detection
              </button>
            </div>
            )}
            <button className="danger-action" type="button" disabled={deletingPage} onClick={() => onDeletePage(page)}>
              {deletingPage ? "Deleting..." : "Delete page"}
            </button>
          </div>
        </div>

        {viewerTab === "manuscript" ? (
          <>
            <div className="protected-image-stage">
              <div className="page-image-canvas">
                <ProtectedImage
                  path={imagePath}
                  token={token}
                  alt="Saved manuscript page"
                  className="page-image"
                  onUnauthorized={onUnauthorized}
                />
                {imageMode === "translated" && (
                  <div className="saved-translation-layer" aria-label="Translated Mkhedruli text overlay">
                    {page.lines.map((line) => (
                      <div
                        key={line.id}
                        className="saved-translation-box"
                        style={getLineBoxStyle(line)}
                        title={line.mkhedruli}
                      >
                        {line.mkhedruli || "—"}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="page-stats">
              <span>
                {page.width} x {page.height}
              </span>
              <span>{page.elapsed_ms} ms</span>
              <span>{page.created_at ? new Date(page.created_at).toLocaleString() : "No date"}</span>
            </div>
          </>
        ) : (
          <PostprocessPanel postprocess={page.postprocess} compact />
        )}
      </div>

      <aside className="editor-panel">
        <div className="editor-head">
          <div>
            <p className="eyebrow">Review</p>
            <h2>Line editor</h2>
          </div>
          <ExportButtons token={token} page={page} onUnauthorized={onUnauthorized} />
        </div>
        <LineEditor token={token} lines={page.lines} onLineUpdated={handleLineUpdated} onUnauthorized={onUnauthorized} />
      </aside>
    </section>
  );
}
