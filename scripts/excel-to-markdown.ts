import fs from "fs/promises"
import { workbookBufferToMarkdown } from "./excel-markdown-utils"

export async function excelToMarkdown(sourcePath: string): Promise<{ markdown: string; warnings: string[] }> {
  const buffer = await fs.readFile(sourcePath)
  return {
    markdown: workbookBufferToMarkdown(buffer),
    warnings: [],
  }
}
