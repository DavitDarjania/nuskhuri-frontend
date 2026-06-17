import { useEffect, useState } from "react";
import { updateLine } from "../lib/api";
import type { OcrLineSaved } from "../types/api";
import { ProtectedImage } from "./ProtectedImage";

type LineEditorProps = {
  token: string;
  lines: OcrLineSaved[];
  onLineUpdated: (line: OcrLineSaved) => void;
  onUnauthorized: () => void;
};

function confidenceTone(confidence: number): "good" | "review" | "low" {
  if (confidence >= 0.8) return "good";
  if (confidence >= 0.6) return "review";
  return "low";
}

function LineRow({
  token,
  line,
  onLineUpdated,
  onUnauthorized,
}: {
  token: string;
  line: OcrLineSaved;
  onLineUpdated: (line: OcrLineSaved) => void;
  onUnauthorized: () => void;
}) {
  const [editedNuskhuri, setEditedNuskhuri] = useState(line.edited_nuskhuri ?? line.nuskhuri ?? "");
  const [editedMkhedruli, setEditedMkhedruli] = useState(line.edited_mkhedruli ?? line.mkhedruli ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setEditedNuskhuri(line.edited_nuskhuri ?? line.nuskhuri ?? "");
    setEditedMkhedruli(line.edited_mkhedruli ?? line.mkhedruli ?? "");
  }, [line]);

  const dirty =
    editedNuskhuri !== (line.edited_nuskhuri ?? line.nuskhuri ?? "") ||
    editedMkhedruli !== (line.edited_mkhedruli ?? line.mkhedruli ?? "");

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const response = await updateLine(
        token,
        line.id,
        {
          edited_nuskhuri: editedNuskhuri,
          edited_mkhedruli: editedMkhedruli,
        },
        onUnauthorized,
      );
      onLineUpdated(response.line);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save line");
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className={`line-row confidence-${confidenceTone(line.confidence)}`}>
      <div className="line-meta">
        <ProtectedImage
          path={line.image_path}
          token={token}
          alt={`Line ${line.line_number}`}
          className="line-crop"
          onUnauthorized={onUnauthorized}
        />
        <div>
          <strong>
            C{line.column_number} · L{line.line_number}
          </strong>
          <span>{Math.round(line.confidence * 100)}%</span>
          {(line.edited_nuskhuri || line.edited_mkhedruli) && <em>Edited</em>}
        </div>
      </div>

      <div className="line-fields">
        <label>
          Raw Nuskhuri
          <textarea className="nuskhuri-text" value={line.raw_nuskhuri} readOnly />
        </label>
        <label>
          Edited Nuskhuri
          <textarea
            className="nuskhuri-text"
            value={editedNuskhuri}
            onChange={(event) => setEditedNuskhuri(event.target.value)}
          />
        </label>
        <label>
          Raw Mkhedruli
          <textarea className="mkhedruli-text" value={line.raw_mkhedruli} readOnly />
        </label>
        <label>
          Edited Mkhedruli
          <textarea
            className="mkhedruli-text"
            value={editedMkhedruli}
            onChange={(event) => setEditedMkhedruli(event.target.value)}
          />
        </label>
      </div>

      <div className="line-actions">
        <button type="button" disabled={!dirty || saving} onClick={handleSave}>
          {saving ? "Saving..." : "Save line"}
        </button>
        {error && <span className="inline-error">{error}</span>}
      </div>
    </article>
  );
}

export function LineEditor({ token, lines, onLineUpdated, onUnauthorized }: LineEditorProps) {
  if (lines.length === 0) {
    return (
      <div className="empty-state">
        <strong>No OCR lines</strong>
        <span>This page did not return saved OCR lines.</span>
      </div>
    );
  }

  return (
    <section className="line-editor">
      {lines.map((line) => (
        <LineRow
          key={line.id}
          token={token}
          line={line}
          onLineUpdated={onLineUpdated}
          onUnauthorized={onUnauthorized}
        />
      ))}
    </section>
  );
}
