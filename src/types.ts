export type BoundingBox = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

export type HealthResponse = {
  ok: true;
  num_classes: number;
  num_vocab: number;
  model_height: number;
  blank_idx: number;
  ocr_batch_size: number;
  max_upload_mb: number;
};

export type OcrLine = {
  id: number;
  col: number;
  line: number;
  image_b64: string;
  nuskhuri: string;
  mkhedruli: string;
  conf: number;
  origH: number;
  bbox: BoundingBox;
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
