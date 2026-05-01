import axios, { AxiosError } from "axios";
import type { OcrErrorResponse, OcrResponse } from "./types";

export const OCR_API_URL =
  import.meta.env.VITE_OCR_API_URL?.replace(/\/$/, "") || "http://localhost:5001";

const api = axios.create({
  baseURL: OCR_API_URL,
  timeout: 180_000,
});

function getApiError(error: unknown, fallback: string): Error {
  if (axios.isAxiosError<OcrErrorResponse>(error)) {
    const axiosError = error as AxiosError<OcrErrorResponse>;
    const message =
      axiosError.response?.data?.error ||
      axiosError.message ||
      fallback;

    return new Error(message);
  }

  return error instanceof Error ? error : new Error(fallback);
}

export async function runOcr(file: File): Promise<OcrResponse> {
  const formData = new FormData();
  formData.append("image", file);

  try {
    const response = await api.post<OcrResponse>("/api/ocr", formData);
    return response.data;
  } catch (error) {
    throw getApiError(error, "OCR request failed");
  }
}
