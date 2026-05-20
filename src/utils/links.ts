const urlPattern = /https?:\/\/[^\s<>"')]+/gi;

export function extractLinks(text: string): string[] {
  return text.match(urlPattern) ?? [];
}

export function extractDomain(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}
