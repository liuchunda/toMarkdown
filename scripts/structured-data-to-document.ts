import { parse as parseCsv } from "csv-parse/sync"
import { parse as parseYaml } from "yaml"
import type { RenderBlock, RenderDocument } from "./types"

type StructuredScalar = string | number | boolean | null
interface StructuredObject {
  [key: string]: StructuredValue
}
type StructuredValue = StructuredScalar | StructuredObject | StructuredValue[]

function isScalar(value: StructuredValue): value is StructuredScalar {
  return value === null || ["string", "number", "boolean"].includes(typeof value)
}

function stringifyScalar(value: StructuredValue): string {
  if (value === null) {
    return "null"
  }
  return String(value)
}

function buildSectionBlocks(value: StructuredValue): RenderBlock[] {
  if (Array.isArray(value)) {
    if (value.every(isScalar)) {
      return [{ type: "list", items: value.map(stringifyScalar) }]
    }

    const objectArray = value.filter((item): item is StructuredObject => {
      return typeof item === "object" && item !== null && !Array.isArray(item)
    })

    if (objectArray.length === value.length && objectArray.length > 0) {
      const headers = Array.from(
        new Set(objectArray.flatMap((item) => Object.keys(item))),
      )
      const rows = objectArray.map((item) =>
        headers.map((header) => stringifyScalar((item[header] as StructuredValue) ?? null)),
      )
      return [{ type: "table", headers, rows }]
    }

    return [
      {
        type: "list",
        items: value.map((item) => JSON.stringify(item)),
      },
    ]
  }

  if (typeof value === "object" && value !== null) {
    return [
      {
        type: "kv",
        entries: Object.entries(value).map(([key, nested]) => ({
          key,
          value: isScalar(nested) ? stringifyScalar(nested) : JSON.stringify(nested),
        })),
      },
    ]
  }

  return [{ type: "paragraph", value: stringifyScalar(value) }]
}

function objectToDocument(data: StructuredObject, title?: string): RenderDocument {
  const sections = Object.entries(data).map(([heading, value]) => ({
    heading,
    blocks: buildSectionBlocks(value),
  }))

  if (sections.length === 0) {
    return {
      title,
      sections: [{ blocks: [{ type: "paragraph", value: "Empty object" }] }],
    }
  }

  return { title, sections }
}

export function jsonToDocument(source: string, title?: string): RenderDocument {
  const parsed = JSON.parse(source) as StructuredValue
  if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
    return objectToDocument(parsed, title)
  }
  return { title, sections: [{ blocks: buildSectionBlocks(parsed) }] }
}

export function yamlToDocument(source: string, title?: string): RenderDocument {
  const parsed = parseYaml(source) as StructuredValue
  if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
    return objectToDocument(parsed, title)
  }
  return { title, sections: [{ blocks: buildSectionBlocks(parsed) }] }
}

export function csvToDocument(source: string, title?: string): {
  document: RenderDocument
  warnings: string[]
} {
  const rows = parseCsv(source, {
    skip_empty_lines: true,
  }) as string[][]

  if (rows.length === 0) {
    return {
      document: {
        title,
        sections: [{ blocks: [{ type: "paragraph", value: "空 CSV 文件" }] }],
      },
      warnings: [],
    }
  }

  const [headers, ...body] = rows
  const warnings: string[] = []
  if (headers.length > 8) {
    warnings.push("CSV 列数较多，Markdown 表格的可读性可能下降。")
  }

  return {
    document: {
      title,
      sections: [
        {
          blocks: [
            {
              type: "table",
              headers,
              rows: body,
            },
          ],
        },
      ],
    },
    warnings,
  }
}
