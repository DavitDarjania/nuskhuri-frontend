import { ChangeEvent, DragEvent, useState } from "react";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/tiff"];

type PageUploaderProps = {
  disabled: boolean;
  processing: boolean;
  maxUploadMb?: number;
  onUpload: (file: File) => void;
};

export function PageUploader({ disabled, processing, maxUploadMb, onUpload }: PageUploaderProps) {
  const [dragging, setDragging] = useState(false);
  const [filename, setFilename] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function validateAndUpload(file: File) {
    setError(null);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Upload JPEG, PNG, WebP, or TIFF.");
      return;
    }
    if (maxUploadMb && file.size > maxUploadMb * 1024 * 1024) {
      setError(`Upload is too large. Maximum size is ${maxUploadMb} MB.`);
      return;
    }
    setFilename(file.name);
    onUpload(file);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) validateAndUpload(file);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) validateAndUpload(file);
  }

  return (
    <label
      className={`upload-zone ${dragging ? "dragging" : ""} ${disabled ? "disabled" : ""}`}
      onDragEnter={() => setDragging(true)}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <input type="file" accept={ACCEPTED_TYPES.join(",")} disabled={disabled} onChange={handleChange} />
      <strong>{processing ? "Processing OCR..." : "Upload manuscript page"}</strong>
      <span>{filename || `Drop image here or click to browse${maxUploadMb ? ` · ${maxUploadMb} MB max` : ""}`}</span>
      {error && <em>{error}</em>}
    </label>
  );
}
