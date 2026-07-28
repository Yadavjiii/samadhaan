import api from "./api";

// Download a file from an authed endpoint and trigger the browser save dialog.
// Uses the axios instance so the Bearer token is attached automatically.
export async function downloadFile(url, fallbackName = "report.xlsx") {
  const res = await api.get(url, { responseType: "blob", timeout: 120000 });

  // Prefer the server-provided filename from Content-Disposition.
  let filename = fallbackName;
  const cd = res.headers["content-disposition"];
  if (cd) {
    const m = /filename="?([^"]+)"?/.exec(cd);
    if (m) filename = m[1];
  }

  const blob = new Blob([res.data], { type: res.data.type || "application/octet-stream" });
  const href = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(href);
}
