import axios from "axios";

const BASE_URL = import.meta.env.VITE_API_URL;

export const api = axios.create({
  baseURL: BASE_URL,
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    // Never forward a staff bearer token through an absolute URL override.
    const trusted = new URL(BASE_URL || "/", window.location.origin);
    const destination = new URL(api.getUri(config), window.location.origin);
    if (
      destination.origin !== trusted.origin ||
      destination.username ||
      destination.password ||
      !["https:", "http:"].includes(destination.protocol) ||
      (window.location.protocol === "https:" && destination.protocol !== "https:")
    )
      throw new Error("Blocked an untrusted API destination.");
    const raw = localStorage.getItem("bookadmin.token");
    if (raw) config.headers.Authorization = `Bearer ${raw}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (typeof window !== "undefined" && err.response?.status === 401) {
      localStorage.removeItem("bookadmin.token");
      localStorage.removeItem("bookadmin.user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  },
);

// Helper to extract error message from API response
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data: unknown = err.response?.data;
    if (data && typeof data === "object") {
      const body = data as Record<string, unknown>;
      const inner =
        body.data && typeof body.data === "object" ? (body.data as Record<string, unknown>) : null;
      const firstError = Array.isArray(inner?.errors)
        ? inner.errors.find((value: unknown) => typeof value === "string" && value.trim())
        : undefined;
      if (typeof firstError === "string") return firstError;
      if (typeof body.message === "string" && body.message.trim()) return body.message;
    }
    if (err.code === "ECONNABORTED" || err.message === "Network Error")
      return "Network error. Please check your connection.";
  }
  if (err instanceof Error && err.message === "Network Error")
    return "Network error. Please check your connection.";
  return "Something went wrong. Please try again.";
}
