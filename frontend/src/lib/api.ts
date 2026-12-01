const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("cloudvault_token");
}

export function setToken(token: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem("cloudvault_token", token);
  }
}

export function clearToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("cloudvault_token");
  }
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      errMsg = errData.detail || errData.message || errMsg;
    } catch {}
    throw new Error(errMsg);
  }

  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    return res.json();
  }
  return res as unknown as T;
}

export function getDownloadUrl(fileId: string, inline = false): string {
  return `${API_BASE}/files/${fileId}/download${inline ? "?inline=true" : ""}`;
}

export async function fetchAuthorizedBlobUrl(
  fileId: string,
  inline = true
): Promise<string> {
  const token = getToken();
  const res = await fetch(getDownloadUrl(fileId, inline), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error("Unable to fetch file content");
  }
  const ct = res.headers.get("content-type") || "";
  if (ct.includes("application/json")) {
    const data = await res.json();
    return data.download_url;
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export function getPublicDownloadUrl(token: string, password?: string): string {
  const q = password ? `?password=${encodeURIComponent(password)}` : "";
  return `${API_BASE}/shares/public/${token}/download${q}`;
}
