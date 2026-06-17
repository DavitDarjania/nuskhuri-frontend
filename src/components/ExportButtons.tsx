import { useState } from "react";
import { downloadExport } from "../lib/api";
import type { PageDetail } from "../types/api";

type ExportButtonsProps = {
  token: string;
  page: PageDetail;
  onUnauthorized: () => void;
};

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function getMkhedruliText(page: PageDetail): string {
  if (page.postprocess?.mkhedruli?.trim()) {
    return page.postprocess.mkhedruli;
  }

  return page.lines.map((line) => line.mkhedruli).join("\n");
}

export function ExportButtons({ token, page, onUnauthorized }: ExportButtonsProps) {
  const [loading, setLoading] = useState<"txt" | "json" | "mkhedruli" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport(format: "txt" | "json") {
    setLoading(format);
    setError(null);
    try {
      const blob = await downloadExport(token, page.id, format, onUnauthorized);
      saveBlob(blob, `nuskhuri-page-${page.id}.${format}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setLoading(null);
    }
  }

  function handleMkhedruliExport() {
    setLoading("mkhedruli");
    setError(null);
    try {
      const blob = new Blob([getMkhedruliText(page)], { type: "text/plain;charset=utf-8" });
      saveBlob(blob, `mkhedruli-page-${page.position ?? page.id}.txt`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not export Georgian text");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="export-actions">
      <button type="button" disabled={loading !== null} onClick={() => handleExport("txt")}>
        {loading === "txt" ? "Exporting..." : "Export TXT"}
      </button>
      <button type="button" disabled={loading !== null} onClick={handleMkhedruliExport}>
        {loading === "mkhedruli" ? "Exporting..." : "Export Georgian TXT"}
      </button>
      <button type="button" disabled={loading !== null} onClick={() => handleExport("json")}>
        {loading === "json" ? "Exporting..." : "Export JSON"}
      </button>
      {error && <span className="inline-error">{error}</span>}
    </div>
  );
}
