import fs from "fs/promises"
import path from "path"
import JSZip from "jszip"
import { workbookBufferToMarkdown } from "./excel-markdown-utils"

interface ExtractedOleTable {
  index: number
  target: string
  markdown: string
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
}

function resolveZipTarget(base: string, target: string): string {
  return path.posix.normalize(path.posix.join(path.posix.dirname(base), target))
}

function collectOleRelationshipIds(documentXml: string): string[] {
  const matches = Array.from(
    documentXml.matchAll(/<o:OLEObject[^>]*ProgID="Excel\.Sheet[^\"]*"[^>]*r:id="([^"]+)"[^>]*>/g),
  )
  return matches.map((match) => match[1])
}

function collectRelationships(relsXml: string): Map<string, string> {
  const relationshipMap = new Map<string, string>()
  const matches = Array.from(
    relsXml.matchAll(/<Relationship[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*>/g),
  )

  for (const match of matches) {
    relationshipMap.set(match[1], decodeXmlText(match[2]))
  }

  return relationshipMap
}

export async function extractOleExcelTables(sourcePath: string): Promise<ExtractedOleTable[]> {
  const sourceBuffer = await fs.readFile(sourcePath)
  const zip = await JSZip.loadAsync(sourceBuffer)
  const documentXml = await zip.file("word/document.xml")?.async("string")
  const relsXml = await zip.file("word/_rels/document.xml.rels")?.async("string")

  if (!documentXml || !relsXml) {
    return []
  }

  const relationshipIds = collectOleRelationshipIds(documentXml)
  const relationships = collectRelationships(relsXml)
  const tables: ExtractedOleTable[] = []

  for (const [index, relationshipId] of relationshipIds.entries()) {
    const target = relationships.get(relationshipId)
    if (!target || !target.endsWith(".xlsx")) {
      continue
    }

    const zipTarget = resolveZipTarget("word/document.xml", target)
    const file = zip.file(zipTarget)
    if (!file) {
      continue
    }

    const buffer = await file.async("nodebuffer")
    tables.push({
      index: index + 1,
      target,
      markdown: workbookBufferToMarkdown(buffer),
    })
  }

  return tables
}

export function injectOleTablesIntoMarkdown(markdown: string, tables: ExtractedOleTable[]): {
  markdown: string
  warnings: string[]
} {
  if (tables.length === 0) {
    return { markdown, warnings: [] }
  }

  const placeholderPattern = new RegExp(
    String.raw`!\[\]\(data:image\/[^\n]+\)\n\n\*\*点击图片可查看完整电子表格\*\*`,
    "g",
  )
  let replacementIndex = 0
  const replaced = markdown.replace(placeholderPattern, () => {
    const table = tables[replacementIndex]
    replacementIndex += 1
    if (!table) {
      return ""
    }
    return `**嵌入表格 ${table.index}（由 Excel 提取）**\n\n${table.markdown}`
  })

  const warnings: string[] = []
  if (replacementIndex !== tables.length) {
    warnings.push(
      `检测到 ${tables.length} 个嵌入 Excel，但只替换了 ${replacementIndex} 处表格占位内容。`,
    )
  }

  return {
    markdown: replaced,
    warnings,
  }
}
