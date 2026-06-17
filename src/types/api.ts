export type User = {
  id: number;
  email: string;
  created_at: string | null;
  updated_at: string | null;
};

export type AuthResponse = {
  ok: true;
  access_token: string;
  user: User;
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

export type DocumentSummary = {
  id: number;
  title: string;
  page_count: number;
  created_at: string | null;
  updated_at: string | null;
};

export type DocumentDetail = DocumentSummary & {
  pages: PageSummary[];
};

export type PageSummary = {
  id: number;
  document_id: number;
  position: number;
  width: number;
  height: number;
  elapsed_ms: number;
  line_count: number;
  created_at: string | null;
};

export type BoundingBox = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

export type OcrLineSaved = {
  id: number;
  page_id: number;
  line_index: number;
  column_number: number;
  line_number: number;
  image_path: string | null;
  bbox: BoundingBox;
  raw_nuskhuri: string;
  raw_mkhedruli: string;
  edited_nuskhuri: string | null;
  edited_mkhedruli: string | null;
  nuskhuri: string;
  mkhedruli: string;
  confidence: number;
  tokens: unknown[];
  created_at: string | null;
  updated_at: string | null;
};

export type PostprocessSuggestion = {
  match: string;
  mkhedruli: string;
  distance: number;
  frequency: number;
};

export type PostprocessReportEntry = {
  token: string;
  token_mkhedruli: string;
  line_number: number;
  position: number;
  in_lexicon: boolean;
  suggestions: PostprocessSuggestion[];
  auto_corrected: boolean;
  corrected_to: string | null;
  corrected_to_mkhedruli: string | null;
};

export type PostprocessResult = {
  enabled?: boolean;
  nuskhuri: string;
  mkhedruli: string;
  report?: PostprocessReportEntry[];
};

export type PageDetail = PageSummary & {
  original_image_path: string;
  debug_image_path: string | null;
  postprocess: PostprocessResult;
  lines: OcrLineSaved[];
};

export type ApiError = {
  ok: false;
  error: string;
};

export type TempOcrLine = {
  id: number;
  col: number;
  line: number;
  image_b64: string;
  nuskhuri: string;
  raw_nuskhuri?: string;
  mkhedruli: string;
  conf: number;
  origH: number;
  tokens?: unknown[];
  bbox: BoundingBox;
};

export type TempOcrResponse = {
  ok: true;
  lines: TempOcrLine[];
  page_image_b64: string;
  debug_image_b64: string | null;
  postprocess?: PostprocessResult;
  image_dims: {
    width: number;
    height: number;
  };
  elapsed_ms: number;
};

export type DocumentsResponse = {
  ok: true;
  documents: DocumentSummary[];
};

export type DocumentResponse = {
  ok: true;
  document: DocumentDetail;
};

export type PageResponse = {
  ok: true;
  page: PageDetail;
};

export type LineResponse = {
  ok: true;
  line: OcrLineSaved;
};
