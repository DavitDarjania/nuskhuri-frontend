import { useMemo, useState } from "react";
import type { PostprocessReportEntry, PostprocessResult } from "../types/api";

type PostprocessPanelProps = {
  postprocess?: PostprocessResult | null;
  compact?: boolean;
};

function getEntryTone(entry: PostprocessReportEntry): string {
  if (entry.auto_corrected) return "auto";
  if (entry.suggestions.length > 0) return "suggested";
  return "none";
}

function getEntryKey(lineNumber: number, position: number): string {
  return `${lineNumber}:${position}`;
}

function splitLineParts(line: string): string[] {
  return line.match(/\S+|\s+/g) ?? [line];
}

export function PostprocessPanel({ postprocess, compact = false }: PostprocessPanelProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [replacements, setReplacements] = useState<Record<string, { nuskhuri: string; mkhedruli: string }>>({});
  const report = postprocess?.report;
  const hasReport = Array.isArray(report);
  const reportByLocation = useMemo(() => {
    const entries = new Map<string, PostprocessReportEntry>();
    if (!hasReport) return entries;
    report.forEach((entry) => {
      entries.set(getEntryKey(entry.line_number, entry.position), entry);
    });
    return entries;
  }, [hasReport, report]);

  if (!postprocess) {
    return (
      <section className={`postprocess-panel ${compact ? "compact" : ""}`}>
        <div className="postprocess-head">
          <div>
            <p className="eyebrow">Post-processing</p>
            <h2>Levenshtein correction</h2>
          </div>
          <span className="postprocess-status disabled">Disabled</span>
        </div>
        <div className="empty-state compact">
          <strong>Post-processing disabled</strong>
          <span>No corrected full-page text was returned for this result.</span>
        </div>
      </section>
    );
  }

  const enabled = postprocess.enabled ?? true;
  const hasUnknownTokens = hasReport && report.length > 0;
  const autoCorrectedCount = hasReport ? report.filter((entry) => entry.auto_corrected).length : 0;
  const suggestedCount = hasReport ? report.filter((entry) => !entry.auto_corrected && entry.suggestions.length > 0).length : 0;

  function setReplacement(entry: PostprocessReportEntry, nuskhuri: string, mkhedruli: string) {
    setReplacements((current) => ({
      ...current,
      [getEntryKey(entry.line_number, entry.position)]: { nuskhuri, mkhedruli },
    }));
    setActiveKey(null);
  }

  return (
    <section className={`postprocess-panel ${compact ? "compact" : ""}`}>
      <div className="postprocess-head">
        <div>
          <p className="eyebrow">Post-processing</p>
          <h2>Correction review</h2>
        </div>
        <span className={`postprocess-status ${enabled ? "enabled" : "disabled"}`}>{enabled ? "Enabled" : "Disabled"}</span>
      </div>

      {hasReport && (
        <div className="postprocess-summary">
          <span>{report.length} unknown tokens</span>
          <span>{autoCorrectedCount} auto-corrected</span>
          <span>{suggestedCount} with suggestions</span>
        </div>
      )}

      {!enabled && (
        <div className="empty-state compact">
          <strong>Post-processing disabled</strong>
          <span>The backend returned OCR without correction processing.</span>
        </div>
      )}

      <div className="postprocess-text-grid">
        <article className="postprocess-inline-card">
          <strong>Corrected Nuskhuri</strong>
          <div className="inline-review-text nuskhuri-text">
            {postprocess.nuskhuri ? (
              postprocess.nuskhuri.split("\n").map((line, lineIndex) => {
                let tokenIndex = 0;
                return (
                  <p key={`${lineIndex}-${line}`}>
                    {splitLineParts(line).map((part, partIndex) => {
                      if (/^\s+$/.test(part)) {
                        return <span key={`${lineIndex}-${partIndex}`}>{part}</span>;
                      }

                      const currentPosition = tokenIndex;
                      tokenIndex += 1;
                      const entry = reportByLocation.get(getEntryKey(lineIndex + 1, currentPosition));
                      if (!entry) {
                        return <span key={`${lineIndex}-${partIndex}`}>{part}</span>;
                      }

                      const key = getEntryKey(entry.line_number, entry.position);
                      const replacement = replacements[key];
                      const visibleText = replacement?.nuskhuri ?? part;
                      const selectedMkhedruli = replacement?.mkhedruli;

                      return (
                        <span key={`${lineIndex}-${partIndex}`} className="inline-token-wrap">
                          <button
                            type="button"
                            className={`inline-correction-token postprocess-${getEntryTone(entry)} ${
                              replacement ? "changed" : ""
                            }`}
                            onClick={() => setActiveKey(activeKey === key ? null : key)}
                            title={`Line ${entry.line_number}, position ${entry.position}`}
                          >
                            {visibleText}
                          </button>
                          {activeKey === key && (
                            <span className="inline-suggestion-popover">
                              <span className="correction-label">Line {entry.line_number} · Position {entry.position}</span>
                              <strong className="mkhedruli-text">{selectedMkhedruli ?? entry.token_mkhedruli}</strong>
                              {entry.corrected_to && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setReplacement(entry, entry.corrected_to ?? entry.token, entry.corrected_to_mkhedruli ?? entry.token_mkhedruli)
                                  }
                                >
                                  Use corrected: {entry.corrected_to}
                                </button>
                              )}
                              {entry.suggestions.length === 0 && <span className="muted">No suggestions returned</span>}
                              {entry.suggestions.map((suggestion) => (
                                <button
                                  key={`${suggestion.match}-${suggestion.distance}-${suggestion.frequency}`}
                                  type="button"
                                  onClick={() => setReplacement(entry, suggestion.match, suggestion.mkhedruli)}
                                >
                                  <strong className="nuskhuri-text">{suggestion.match}</strong>
                                  <span className="mkhedruli-text">{suggestion.mkhedruli}</span>
                                  <small>
                                    Distance {suggestion.distance} · Frequency {suggestion.frequency}
                                  </small>
                                </button>
                              ))}
                              {replacement && (
                                <button type="button" onClick={() => setReplacement(entry, entry.token, entry.token_mkhedruli)}>
                                  Restore original: {entry.token}
                                </button>
                              )}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </p>
                );
              })
            ) : (
              <p>—</p>
            )}
          </div>
        </article>
        <article>
          <strong>Corrected Mkhedruli</strong>
          <p className="mkhedruli-text">{postprocess.mkhedruli || "—"}</p>
        </article>
      </div>

      {!hasReport && (
        <div className="empty-state compact">
          <strong>No post-processing report</strong>
          <span>
            The backend response did not include postprocess.report, so token suggestions and Levenshtein distances are unavailable here.
          </span>
        </div>
      )}

      {hasReport && !hasUnknownTokens && (
        <div className="empty-state compact">
          <strong>No unknown tokens found</strong>
          <span>The correction pass did not find tokens requiring suggestions.</span>
        </div>
      )}

      {hasUnknownTokens && (
        <div className="postprocess-legend">
          <span className="legend-auto">Auto-corrected</span>
          <span className="legend-suggested">Suggestions available</span>
          <span className="legend-none">No suggestions</span>
        </div>
      )}
    </section>
  );
}
