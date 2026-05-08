import type { RenderBlock, RenderDocument } from "./types"

function renderBlock(block: RenderBlock): string {
  switch (block.type) {
    case "paragraph":
      return block.value.trim()
    case "list":
      return block.items.map((item) => `- ${item}`).join("\n")
    case "ordered-list":
      return block.items.map((item, index) => `${index + 1}. ${item}`).join("\n")
    case "table": {
      const header = `| ${block.headers.join(" | ")} |`
      const separator = `| ${block.headers.map(() => "---").join(" | ")} |`
      const rows = block.rows.map((row) => `| ${row.join(" | ")} |`).join("\n")
      return [header, separator, rows].filter(Boolean).join("\n")
    }
    case "code": {
      const language = block.language ?? ""
      return `\`\`\`${language}\n${block.value}\n\`\`\``
    }
    case "kv":
      return block.entries.map((entry) => `- ${entry.key}: ${entry.value}`).join("\n")
  }
}

export function renderMarkdown(document: RenderDocument): string {
  const parts: string[] = []

  if (document.title) {
    parts.push(`# ${document.title.trim()}`)
  }

  for (const section of document.sections) {
    if (section.heading) {
      parts.push(`## ${section.heading.trim()}`)
    }
    for (const block of section.blocks) {
      const rendered = renderBlock(block).trim()
      if (rendered) {
        parts.push(rendered)
      }
    }
  }

  return `${parts.join("\n\n").trim()}\n`
}
