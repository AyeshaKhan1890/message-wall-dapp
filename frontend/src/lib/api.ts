// Typed client for the Express backend. The frontend never reads the chain for data - the backend is the read layer.
import { API_URL } from "../config";
import type { MessageDetail, MessageItem, Page, Stats } from "./types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { signal, headers: { accept: "application/json" } });
  } catch {
    throw new ApiError(0, "Cannot reach the backend. Is it running?");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(res.status, body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  messages: (page = 1, pageSize = 10, signal?: AbortSignal) =>
    get<Page<MessageItem>>(`/api/messages?page=${page}&pageSize=${pageSize}`, signal),
  message: (id: string, page = 1, pageSize = 20, signal?: AbortSignal) =>
    get<MessageDetail>(`/api/messages/${encodeURIComponent(id)}?page=${page}&pageSize=${pageSize}`, signal),
  stats: (signal?: AbortSignal) => get<Stats>("/api/stats", signal),
};
