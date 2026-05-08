import type { RenderBlock, RenderDocument, RenderSection } from "./types"

function isUnorderedListLine(line: string): boolean {
  return /^\s*[-*+]\s+/.test(line)
}

function isOrderedListLine(line: string): boolean {
  return /^\s*\d+[.)、．。]\s*/.test(line)
}

function stripListMarker(line: string): string {
  return line.replace(/^\s*(?:[-*+]\s+|\d+[.)、．。]\s*)/, "").trim()
}

function isKeyValueLine(line: string): boolean {
  return /^[^:：\n]{1,80}[:：]\s*.+$/.test(line.trim())
}

function isHeadingCandidate(paragraph: string): boolean {
  const trimmed = paragraph.trim()
  if (!trimmed || trimmed.includes("\n") || trimmed.length > 30) {
    return false
  }

  if (isUnorderedListLine(trimmed) || isOrderedListLine(trimmed) || isKeyValueLine(trimmed)) {
    return false
  }

  if (/[:：]$/.test(trimmed)) {
    return true
  }

  return !/[。！？.!?]$/.test(trimmed)
}

function normalizeHeading(paragraph: string): string {
  return paragraph.trim().replace(/[:：]$/, "")
}

function parseKeyValueLines(lines: string[]): RenderBlock | null {
  if (lines.length === 0 || !lines.every(isKeyValueLine)) {
    return null
  }

  return {
    type: "kv",
    entries: lines.map((line) => {
      const index = Math.max(line.indexOf(":"), line.indexOf("："))
      return {
        key: line.slice(0, index).trim(),
        value: line.slice(index + 1).trim(),
      }
    }),
  }
}

function parseParagraphBlock(paragraph: string): RenderBlock {
  const lines = paragraph
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)

  if (lines.length > 0 && lines.every(isOrderedListLine)) {
    return {
      type: "ordered-list",
      items: lines.map(stripListMarker),
    }
  }

  if (lines.length > 0 && lines.every(isUnorderedListLine)) {
    return {
      type: "list",
      items: lines.map(stripListMarker),
    }
  }

  const kvBlock = parseKeyValueLines(lines)
  if (kvBlock) {
    return kvBlock
  }

  return {
    type: "paragraph",
    value: lines.join(" "),
  }
}

export function textToDocument(text: string, title?: string): RenderDocument {
  const normalized = text.replace(/\\n/g, "\n").replace(/\r\n?/g, "\n").trim()
  const paragraphs = normalized.length === 0 ? [] : normalized.split(/\n\s*\n/)
  const sections: RenderSection[] = []
  let resolvedTitle = title
  let currentSection: RenderSection = { blocks: [] }

  for (const [index, rawParagraph] of paragraphs.entries()) {
    const paragraph = rawParagraph.trim()
    if (!paragraph) {
      continue
    }

    const paragraphLines = paragraph
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
    const leadingLine = paragraphLines[0] ?? ""

    if (!resolvedTitle && index === 0 && isHeadingCandidate(leadingLine) && paragraphLines.length === 1) {
      resolvedTitle = normalizeHeading(leadingLine)
      continue
    }

    if (paragraphLines.length > 1 && isHeadingCandidate(leadingLine)) {
      if (currentSection.blocks.length > 0) {
        sections.push(currentSection)
      }
      currentSection = {
        heading: normalizeHeading(leadingLine),
        blocks: [],
      }
      currentSection.blocks.push(parseParagraphBlock(paragraphLines.slice(1).join("\n")))
      continue
    }

    if (isHeadingCandidate(paragraph)) {
      if (currentSection.blocks.length > 0) {
        sections.push(currentSection)
      }
      currentSection = {
        heading: normalizeHeading(paragraph),
        blocks: [],
      }
      continue
    }

    currentSection.blocks.push(parseParagraphBlock(paragraph))
  }

  if (currentSection.blocks.length > 0 || sections.length === 0) {
    sections.push(currentSection)
  }

  return {
    title: resolvedTitle,
    sections,
  }
}
