import { ChangeEvent, CSSProperties, DragEvent, useEffect, useMemo, useRef, useState } from "react";
import { runOcr } from "./api";
import type { OcrLine, OcrResponse } from "./types";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/tiff"];

type ImageMode = "translated" | "debug" | "page";
type Status = "idle" | "processing";
type Language = "ka" | "en";

const translations = {
  ka: {
    brand: "ნუსხური OCR",
    heroTitle: "ნუსხური ხელნაწერის გაცოცხლება მხედრულ ტექსტად",
    heroDescription:
      "ატვირთეთ ძველი გვერდის ფოტო, შეამოწმეთ აღმოჩენილი ხაზები და მიიღეთ მხედრული ტრანსკრიფცია მშვიდ, პერგამენტის მსგავს სამუშაო სივრცეში.",
    selectManuscript: "ხელნაწერის არჩევა",
    processingIssue: "დამუშავების პრობლემა",
    invalidFile: "ატვირთეთ JPEG, PNG, WebP ან TIFF ფორმატის ხელნაწერის სურათი.",
    tooLargePrefix: "ეს ფაილი არის",
    tooLargeSuffix: "ატვირთეთ 25 MB-ზე ნაკლები სურათი.",
    networkError: "ხელნაწერის დამუშავება ახლა ვერ მოხერხდა. სცადეთ ხელახლა ცოტა ხანში.",
    previewTitle: "ხელნაწერის გადახედვა",
    chooseImage: "დასაწყებად აირჩიეთ გვერდის სურათი",
    image: "სურათი",
    modernText: "მხედრული ტექსტი",
    original: "ორიგინალი",
    detection: "ამოცნობა",
    dropImage: "ჩააგდეთ ხელნაწერის სურათი აქ",
    formats: "JPEG, PNG, WebP ან TIFF",
    runningOcr: "მიმდინარეობს ამოცნობა",
    column: "სვეტი",
    line: "ხაზი",
    noMkhedruli: "მხედრული ტექსტი არ არის",
    noNuskhuri: "ნუსხური ტექსტი არ არის",
    lineResults: "ხაზების შედეგები",
    detectedLines: "აღმოჩენილი ხაზი",
    awaitingUpload: "ველოდებით ატვირთვას",
    copyText: "ტექსტის კოპირება",
    copied: "დაკოპირდა",
    emptyTitle: "ტრანსკრიფცია აქ გამოჩნდება",
    emptyDescription:
      "ყოველი აღმოჩენილი ხაზი გამოჩნდება ფრაგმენტით, ორიგინალი ტექსტით, თანამედროვე ქართულით და სანდოობის მაჩვენებლით.",
    tableLine: "ხაზი",
    tableCrop: "ფრაგმენტი",
    tableText: "ტექსტი",
    tableConfidence: "სანდ.",
    lines: "ხაზები",
    none: "არ არის",
    dimensions: "ზომა",
    elapsed: "დრო",
    overlayLabel: "მხედრული ქართული ტექსტის ფენა",
    viewerLabel: "ხელნაწერის სურათის ნახვა",
    resultsLabel: "OCR შედეგები",
    modeLabel: "სურათის რეჟიმი",
    georgian: "ქართული",
    english: "English",
  },
  en: {
    brand: "Nuskhuri OCR",
    heroTitle: "Revive Nuskhuri manuscripts as Mkhedruli text",
    heroDescription:
      "Upload an old page image, inspect the detected lines, and receive a Mkhedruli transcription in a calm parchment-like workspace.",
    selectManuscript: "Select manuscript",
    processingIssue: "Processing issue",
    invalidFile: "Upload a JPEG, PNG, WebP, or TIFF manuscript image.",
    tooLargePrefix: "This file is",
    tooLargeSuffix: "Upload an image under 25 MB.",
    networkError: "The manuscript could not be processed right now. Please try again shortly.",
    previewTitle: "Manuscript preview",
    chooseImage: "Choose a page image to begin",
    image: "image",
    modernText: "Mkhedruli text",
    original: "Original",
    detection: "Detection",
    dropImage: "Drop a manuscript image here",
    formats: "JPEG, PNG, WebP, or TIFF",
    runningOcr: "Running OCR",
    column: "Column",
    line: "Line",
    noMkhedruli: "No Mkhedruli text",
    noNuskhuri: "No Nuskhuri text",
    lineResults: "Line results",
    detectedLines: "detected lines",
    awaitingUpload: "Awaiting upload",
    copyText: "Copy text",
    copied: "Copied",
    emptyTitle: "Your transcription will appear here",
    emptyDescription:
      "Each detected line is shown with its crop, original script, converted text, and confidence.",
    tableLine: "Line",
    tableCrop: "Crop",
    tableText: "Text",
    tableConfidence: "Conf.",
    lines: "Lines",
    none: "none",
    dimensions: "Dimensions",
    elapsed: "Elapsed",
    overlayLabel: "Mkhedruli Georgian text overlay",
    viewerLabel: "Manuscript image viewer",
    resultsLabel: "OCR results",
    modeLabel: "Image mode",
    georgian: "ქართული",
    english: "English",
  },
} satisfies Record<Language, Record<string, string>>;

function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`;
}

function confidenceTone(confidence: number): "good" | "review" | "low" {
  if (confidence >= 0.8) return "good";
  if (confidence >= 0.6) return "review";
  return "low";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function downloadText(filename: string, content: string, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function buildTranscript(lines: OcrLine[], key: "nuskhuri" | "mkhedruli") {
  return lines.map((line) => line[key]).join("\n");
}

function buildCsv(lines: OcrLine[]) {
  const headers = ["id", "column", "line", "confidence", "nuskhuri", "mkhedruli"];
  const rows = lines.map((line) =>
    [
      line.id,
      line.col,
      line.line,
      line.conf.toFixed(3),
      line.nuskhuri,
      line.mkhedruli,
    ]
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(","),
  );

  return [headers.join(","), ...rows].join("\n");
}

function getLineBoxStyle(line: OcrLine, result: OcrResponse): CSSProperties {
  const { width, height } = result.image_dims;
  const boxHeight = Math.max(line.bbox.bottom - line.bbox.top, 1);
  const scaledFontSize = Math.max(7, Math.min(18, boxHeight * 0.26));

  return {
    left: `${(line.bbox.left / width) * 100}%`,
    top: `${(line.bbox.top / height) * 100}%`,
    width: `${((line.bbox.right - line.bbox.left) / width) * 100}%`,
    height: `${(boxHeight / height) * 100}%`,
    fontSize: `${scaledFontSize}px`,
  };
}

function App() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageStageRef = useRef<HTMLDivElement | null>(null);
  const [language, setLanguage] = useState<Language>("ka");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<OcrResponse | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [imageMode, setImageMode] = useState<ImageMode>("debug");
  const [activeLineId, setActiveLineId] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const activeLine = useMemo(
    () => result?.lines.find((line) => line.id === activeLineId) || null,
    [activeLineId, result],
  );

  const displayedImage = result
    ? imageMode === "debug" && result.debug_image_b64
      ? result.debug_image_b64
      : result.page_image_b64
    : previewUrl;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    imageStageRef.current?.scrollTo({ top: 0, left: 0 });
  }, [result, imageMode]);

  async function copy(label: string, value: string) {
    await navigator.clipboard.writeText(value);
    setCopiedLabel(label);
    window.setTimeout(() => setCopiedLabel(null), 1400);
  }

  async function handleFile(file: File) {
    setError(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError(t.invalidFile);
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setError(`${t.tooLargePrefix} ${formatBytes(file.size)}. ${t.tooLargeSuffix}`);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setSelectedFile(file);
    setResult(null);
    setActiveLineId(null);
    setImageMode("translated");
    setStatus("processing");

    try {
      const response = await runOcr(file);
      setResult(response);
      setActiveLineId(response.lines[0]?.id ?? null);
      setImageMode("translated");
      setStatus("idle");
    } catch (err) {
      setStatus("idle");
      const message = err instanceof Error ? err.message : "OCR failed";
      setError(
        message === "Network Error"
          ? t.networkError
          : message,
      );
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) handleFile(file);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  const isUploadDisabled = status === "processing";
  const totalText = result ? buildTranscript(result.lines, "mkhedruli") : "";
  const t = translations[language];

  return (
    <main className="shell" lang={language}>
      <section className="hero">
        <div className="language-switcher" aria-label="Language">
          <button
            type="button"
            className={language === "ka" ? "active" : ""}
            onClick={() => setLanguage("ka")}
          >
            {t.georgian}
          </button>
          <button
            type="button"
            className={language === "en" ? "active" : ""}
            onClick={() => setLanguage("en")}
          >
            {t.english}
          </button>
        </div>

        <div className="hero-copy">
          <p className="eyebrow">{t.brand}</p>
          <h1>{t.heroTitle}</h1>
          <p>{t.heroDescription}</p>
          <div className="hero-actions">
            <button
              className="button primary"
              type="button"
              disabled={isUploadDisabled}
              onClick={() => fileInputRef.current?.click()}
            >
              {t.selectManuscript}
            </button>
            {selectedFile && <span>{selectedFile.name}</span>}
          </div>
        </div>

      </section>

      {error && (
        <section className="alert" role="alert">
          <strong>{t.processingIssue}</strong>
          <span>{error}</span>
        </section>
      )}

      <section className="workspace">
        <section className="viewer-panel" aria-label={t.viewerLabel}>
          <div className="viewer-toolbar">
            <div>
              <strong>{selectedFile?.name || t.previewTitle}</strong>
              <span>{selectedFile ? `${formatBytes(selectedFile.size)} ${t.image}` : t.chooseImage}</span>
            </div>

            {result && (
              <div className="segmented" aria-label={t.modeLabel}>
                <button
                  type="button"
                  className={imageMode === "translated" ? "active" : ""}
                  onClick={() => setImageMode("translated")}
                >
                  {t.modernText}
                </button>
                <button
                  type="button"
                  className={imageMode === "page" ? "active" : ""}
                  onClick={() => setImageMode("page")}
                >
                  {t.original}
                </button>
                <button
                  type="button"
                  className={imageMode === "debug" ? "active" : ""}
                  disabled={!result.debug_image_b64}
                  onClick={() => setImageMode("debug")}
                >
                  {t.detection}
                </button>
              </div>
            )}
          </div>

          <div ref={imageStageRef} className="image-stage">
            {displayedImage ? (
              <div className="image-canvas">
                <img src={displayedImage} alt="Manuscript preview" />
                {result && imageMode === "translated" && (
                  <div className="translation-layer" aria-label={t.overlayLabel}>
                    {result.lines.map((line) => (
                      <button
                        key={line.id}
                        type="button"
                        className={`translation-box ${activeLineId === line.id ? "active" : ""}`}
                        style={getLineBoxStyle(line, result)}
                        onClick={() => setActiveLineId(line.id)}
                        title={line.mkhedruli}
                      >
                        {line.mkhedruli || "—"}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <label
                className={`drop-zone ${isDragging ? "dragging" : ""}`}
                onDragEnter={() => setIsDragging(true)}
                onDragOver={(event) => event.preventDefault()}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES.join(",")}
                  disabled={isUploadDisabled}
                  onChange={handleInputChange}
                />
                <span className="upload-mark" aria-hidden="true">
                  +
                </span>
                <strong>{t.dropImage}</strong>
                <small>{t.formats}</small>
              </label>
            )}

            {displayedImage && (
              <input
                ref={fileInputRef}
                className="hidden-input"
                type="file"
                accept={ACCEPTED_TYPES.join(",")}
                disabled={isUploadDisabled}
                onChange={handleInputChange}
              />
            )}

            {status === "processing" && (
              <div className="processing-overlay">
                <span className="spinner" aria-hidden="true" />
                <strong>{t.runningOcr}</strong>
              </div>
            )}
          </div>

          {activeLine && (
            <div className="line-detail">
              <img src={activeLine.image_b64} alt={`Line crop ${activeLine.id}`} />
              <div>
                <span>{t.column} {activeLine.col} · {t.line} {activeLine.line}</span>
                <strong className="mkhedruli-text">{activeLine.mkhedruli || t.noMkhedruli}</strong>
                <small className="nuskhuri-text">{activeLine.nuskhuri || t.noNuskhuri}</small>
              </div>
            </div>
          )}
        </section>

        <aside className="results-panel" aria-label={t.resultsLabel}>
          <div className="results-head">
            <div>
              <p className="eyebrow">{t.lineResults}</p>
              <h2>{result ? `${result.lines.length} ${t.detectedLines}` : t.awaitingUpload}</h2>
            </div>

            {result && (
              <div className="copy-actions">
                <button type="button" onClick={() => copy("Mkhedruli", totalText)}>
                  {copiedLabel === "Mkhedruli" ? t.copied : t.copyText}
                </button>
                <button type="button" onClick={() => downloadText("nuskhuri-ocr.csv", buildCsv(result.lines), "text/csv;charset=utf-8")}>
                  CSV
                </button>
              </div>
            )}
          </div>

          {!result && (
            <div className="empty-state">
              <strong>{t.emptyTitle}</strong>
              <span>{t.emptyDescription}</span>
            </div>
          )}

          {result && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t.tableLine}</th>
                    <th>{t.tableCrop}</th>
                    <th>{t.tableText}</th>
                    <th>{t.tableConfidence}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.lines.map((line) => (
                    <tr
                      key={line.id}
                      className={activeLineId === line.id ? "selected-row" : ""}
                      onClick={() => setActiveLineId(line.id)}
                    >
                      <td>
                        <strong>C{line.col}</strong>
                        <span>L{line.line}</span>
                      </td>
                      <td>
                        <img className="line-crop" src={line.image_b64} alt={`Column ${line.col}, line ${line.line}`} />
                      </td>
                      <td>
                        <p className="nuskhuri-text">{line.nuskhuri || "—"}</p>
                        <p className="mkhedruli-text">{line.mkhedruli || "—"}</p>
                      </td>
                      <td>
                        <span className={`confidence ${confidenceTone(line.conf)}`}>
                          {formatConfidence(line.conf)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </aside>
      </section>

      <footer className="status-strip">
        <span>{t.lines}: {result ? result.lines.length : t.none}</span>
        <span>
          {t.dimensions}: {result ? `${result.image_dims.width} x ${result.image_dims.height}` : t.none}
        </span>
        <span>{t.elapsed}: {result ? `${result.elapsed_ms} ms` : t.none}</span>
      </footer>
    </main>
  );
}

export default App;
