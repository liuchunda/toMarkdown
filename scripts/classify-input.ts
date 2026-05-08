import path from "path"
import type { ClassifiedInput, ConversionMode, DetectedFormat } from "./types"

const EXTENSION_MAP: Record<string, { format: DetectedFormat; mode: ConversionMode }> = {
  ".txt": { format: "txt", mode: "plain-text" },
  ".md": { format: "md", mode: "markdown-normalize" },
  ".html": { format: "html", mode: "html" },
  ".htm": { format: "html", mode: "html" },
  ".json": { format: "json", mode: "structured-data" },
  ".yaml": { format: "yaml", mode: "structured-data" },
  ".yml": { format: "yaml", mode: "structured-data" },
  ".csv": { format: "csv", mode: "structured-data" },
  ".docx": { format: "docx", mode: "docx" },
  ".xlsx": { format: "xlsx", mode: "excel" },
  ".xls": { format: "xls", mode: "excel" },
}

export function classifyTextInput(rawText: string): ClassifiedInput {
  return {
    inputType: "text",
    detectedFormat: "text",
    conversionMode: "plain-text",
    rawText,
  }
}

export function classifyFileInput(sourcePath: string): ClassifiedInput | null {
  const extension = path.extname(sourcePath).toLowerCase()
  const detected = EXTENSION_MAP[extension]
  if (!detected) {
    return null
  }

  return {
    inputType: "file",
    detectedFormat: detected.format,
    conversionMode: detected.mode,
    sourcePath,
  }
}
