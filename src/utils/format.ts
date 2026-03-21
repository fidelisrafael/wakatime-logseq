export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatTimestamp(timestamp: number | null): string {
  if (!timestamp) {
    return "Ainda nao";
  }

  return new Date(timestamp).toLocaleString();
}

export function normalizePageName(input: string): string {
  return input.trim().replace(/\s+/g, " ");
}
