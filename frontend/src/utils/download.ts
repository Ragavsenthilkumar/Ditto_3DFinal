import { api } from "../services/api";

/**
 * Download a generated model or report from the backend and trigger a browser save.
 * Throws a descriptive Error if the server returns a non-OK status or network error.
 */
export async function downloadFileFromApi(
  relativeOrAbsoluteUrl: string,
  fallbackFilename: string
): Promise<void> {
  const url = api.resolveUrl(relativeOrAbsoluteUrl);
  if (!url) {
    throw new Error("Download URL is not available for this model.");
  }

  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    let detail = `Download failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.detail) {
        detail = typeof json.detail === "string" ? json.detail : JSON.stringify(json.detail);
      }
    } catch {
      // ignore non-JSON error responses
    }
    throw new Error(detail);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition");
  let filename = fallbackFilename;
  if (disposition) {
    const match = /filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i.exec(disposition);
    if (match?.[1]) {
      filename = decodeURIComponent(match[1]);
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
