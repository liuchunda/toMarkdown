export function normalizeMarkdown(markdown: string): string {
  const normalized = markdown
    .replace(/\r\n?/g, "\n")
    .replace(/^\\-\s/gm, "- ")
    .replace(/^-\s{2,}/gm, "- ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()

  return `${normalized}\n`
}
