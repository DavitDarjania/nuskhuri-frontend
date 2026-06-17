import { clearStoredToken, getStoredToken } from "./auth";
import type {
  AuthResponse,
  DocumentResponse,
  DocumentsResponse,
  HealthResponse,
  LineResponse,
  PageResponse,
  TempOcrResponse,
  User,
} from "../types/api";

export const API_URL =
  import.meta.env.VITE_OCR_API_URL?.replace(/\/$/, "") || "http://localhost:5001";

const DEFAULT_TIMEOUT_MS = 180_000;
const HEALTH_TIMEOUT_MS = 10_000;

const STATUS_MESSAGES: Record<number, string> = {
  400: "The request is invalid. Please check the submitted values.",
  401: "Your session has expired. Please log in again.",
  403: "You do not have permission to access this resource.",
  404: "The requested resource was not found.",
  409: "A matching record already exists.",
  413: "The uploaded image is too large.",
  500: "The server could not complete this request.",
};

type RequestOptions = RequestInit & {
  token?: string | null;
  onUnauthorized?: () => void;
  timeoutMs?: number;
};

async function parsePayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  const text = await response.text();
  return text ? { error: text } : {};
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { token: requestToken, onUnauthorized, timeoutMs = DEFAULT_TIMEOUT_MS, ...fetchOptions } = options;
  const token = requestToken ?? getStoredToken();
  const headers = new Headers(fetchOptions.headers);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (fetchOptions.body && !(fetchOptions.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The request timed out. Please try again with a smaller image or retry when the server is less busy.");
    }
    if (error instanceof TypeError) {
      throw new Error("The OCR service is unreachable. Please check your connection and try again.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }
  const payload = await parsePayload(response);

  if (response.status === 401) {
    clearStoredToken();
    onUnauthorized?.();
  }

  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      "error" in payload &&
      typeof payload.error === "string"
        ? payload.error
        : STATUS_MESSAGES[response.status] || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export function register(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getMe(token: string, onUnauthorized: () => void): Promise<{ ok: true; user: User }> {
  return apiRequest<{ ok: true; user: User }>("/api/auth/me", { token, onUnauthorized });
}

export function deleteAccount(token: string, onUnauthorized: () => void): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>("/api/auth/me", {
    method: "DELETE",
    token,
    onUnauthorized,
  });
}

export function getHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/api/health", { token: null, timeoutMs: HEALTH_TIMEOUT_MS });
}

export function listDocuments(token: string, onUnauthorized: () => void): Promise<DocumentsResponse> {
  return apiRequest<DocumentsResponse>("/api/documents", { token, onUnauthorized });
}

export function createDocument(
  token: string,
  title: string,
  onUnauthorized: () => void,
): Promise<DocumentResponse> {
  return apiRequest<DocumentResponse>("/api/documents", {
    method: "POST",
    token,
    onUnauthorized,
    body: JSON.stringify({ title }),
  });
}

export function getDocument(
  token: string,
  documentId: number,
  onUnauthorized: () => void,
): Promise<DocumentResponse> {
  return apiRequest<DocumentResponse>(`/api/documents/${documentId}`, { token, onUnauthorized });
}

export function updateDocument(
  token: string,
  documentId: number,
  title: string,
  onUnauthorized: () => void,
): Promise<DocumentResponse> {
  return apiRequest<DocumentResponse>(`/api/documents/${documentId}`, {
    method: "PATCH",
    token,
    onUnauthorized,
    body: JSON.stringify({ title }),
  });
}

export function deleteDocument(
  token: string,
  documentId: number,
  onUnauthorized: () => void,
): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>(`/api/documents/${documentId}`, {
    method: "DELETE",
    token,
    onUnauthorized,
  });
}

export function uploadDocumentPage(
  token: string,
  documentId: number,
  file: File,
  onUnauthorized: () => void,
): Promise<PageResponse> {
  const formData = new FormData();
  formData.append("image", file);

  return apiRequest<PageResponse>(`/api/documents/${documentId}/pages/ocr`, {
    method: "POST",
    token,
    onUnauthorized,
    body: formData,
  });
}

export function getPage(token: string, pageId: number, onUnauthorized: () => void): Promise<PageResponse> {
  return apiRequest<PageResponse>(`/api/pages/${pageId}`, { token, onUnauthorized });
}

export function deletePage(token: string, pageId: number, onUnauthorized: () => void): Promise<{ ok: true }> {
  return apiRequest<{ ok: true }>(`/api/pages/${pageId}`, {
    method: "DELETE",
    token,
    onUnauthorized,
  });
}

export function updateLine(
  token: string,
  lineId: number,
  body: { edited_nuskhuri: string; edited_mkhedruli: string },
  onUnauthorized: () => void,
): Promise<LineResponse> {
  return apiRequest<LineResponse>(`/api/lines/${lineId}`, {
    method: "PATCH",
    token,
    onUnauthorized,
    body: JSON.stringify(body),
  });
}

export function runQuickOcr(file: File): Promise<TempOcrResponse> {
  const formData = new FormData();
  formData.append("image", file);

  return apiRequest<TempOcrResponse>("/api/ocr", {
    method: "POST",
    token: null,
    body: formData,
  });
}

export async function downloadExport(
  token: string,
  pageId: number,
  format: "txt" | "json",
  onUnauthorized: () => void,
): Promise<Blob> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/pages/${pageId}/export.${format}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("Export timed out. Please try again.");
    }
    if (error instanceof TypeError) {
      throw new Error("The OCR service is unreachable. Please check your connection and try again.");
    }
    throw error;
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (response.status === 401) {
    clearStoredToken();
    onUnauthorized();
  }

  if (!response.ok) {
    let message = STATUS_MESSAGES[response.status] || `Export failed with status ${response.status}`;
    try {
      const payload = await parsePayload(response);
      if (typeof payload === "object" && payload !== null && "error" in payload && typeof payload.error === "string") {
        message = payload.error;
      }
    } catch {
      // Keep the status-based message when the export error body is not readable JSON.
    }
    throw new Error(message);
  }

  return response.blob();
}
