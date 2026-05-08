import mammoth from "mammoth"
import { extractOleExcelTables, injectOleTablesIntoMarkdown } from "./docx-ole-excel"
import { htmlToMarkdown } from "./html-to-markdown"

export async function docxToMarkdown(sourcePath: string): Promise<{ markdown: string; warnings: string[] }> {
  const result = await mammoth.convertToHtml({ path: sourcePath })
  const htmlResult = htmlToMarkdown(result.value, { expectFragment: true })
  const oleTables = await extractOleExcelTables(sourcePath)
  const injected = injectOleTablesIntoMarkdown(htmlResult.markdown, oleTables)
  const warnings = [
    ...result.messages.map((message: { message: string }) => `DOCX 原始提示：${message.message}`),
    ...htmlResult.warnings,
    ...injected.warnings,
  ]

  return {
    markdown: injected.markdown,
    warnings,
  }
}
