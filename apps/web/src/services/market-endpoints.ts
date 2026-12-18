import { marketSocketPath } from "@marketpulse/shared";

export function resolveApiOrigin(value: string | undefined, secure: boolean) {
  if (!value?.trim()) return "";
  const url = new URL(value.trim());
  if (
    (url.protocol !== "https:" && (secure || url.protocol !== "http:")) ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "VITE_API_URL must be an HTTP(S) origin (HTTPS when hosted)",
    );
  }
  return url.origin;
}

export function resolveSocketUrl(
  value: string | undefined,
  apiOrigin: string,
  pageUrl: string,
) {
  const page = new URL(pageUrl);
  const base = new URL(apiOrigin || page.origin);
  const url = value?.trim()
    ? new URL(value.trim())
    : new URL(marketSocketPath, base);
  if (!value?.trim())
    url.protocol = base.protocol === "https:" ? "wss:" : "ws:";

  const secure = page.protocol === "https:" || base.protocol === "https:";
  if (
    (url.protocol !== "wss:" && (secure || url.protocol !== "ws:")) ||
    url.username ||
    url.password ||
    url.pathname !== marketSocketPath ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "VITE_WS_URL must be a WebSocket URL at /ws (WSS when hosted)",
    );
  }
  return url.href;
}
