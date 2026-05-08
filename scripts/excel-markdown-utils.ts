import XLSX from "xlsx"

function trimTrailingEmptyCells(rows: string[][]): string[][] {
  let maxColumns = 0
  for (const row of rows) {
    let lastNonEmpty = -1
    for (let index = row.length - 1; index >= 0; index -= 1) {
      if ((row[index] ?? "").toString().trim() !== "") {
        lastNonEmpty = index
        break
      }
    }
    maxColumns = Math.max(maxColumns, lastNonEmpty + 1)
  }

  return rows
    .map((row) => row.slice(0, maxColumns).map((cell) => String(cell ?? "")))
    .filter((row) => row.some((cell) => cell.trim() !== ""))
}

function padRows(rows: string[][]): string[][] {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0)
  return rows.map((row) => [...row, ...Array.from({ length: width - row.length }, () => "")])
}

function escapeTableCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, "<br>").trim()
}

function countNonEmptyCells(row: string[]): number {
  return row.filter((cell) => cell.trim() !== "").length
}

function isLikelyNoteRow(row: string[]): boolean {
  const firstCell = (row[0] ?? "").trim()
  if (!firstCell) {
    return false
  }

  const nonEmptyCount = countNonEmptyCells(row)
  if (nonEmptyCount !== 1) {
    return false
  }

  return /须知|说明|备注|注意|提示/.test(firstCell) || firstCell.includes("\n")
}

function splitNoteLines(value: string): string[] {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function extractLeadingNotes(rows: string[][]): { notes: string[]; tableRows: string[][] } {
  const notes: string[] = []
  let tableStart = 0

  for (const row of rows) {
    if (!isLikelyNoteRow(row)) {
      break
    }

    notes.push(...splitNoteLines(row[0] ?? ""))
    tableStart += 1
  }

  return {
    notes,
    tableRows: rows.slice(tableStart),
  }
}

function notesToMarkdown(notes: string[]): string {
  if (notes.length === 0) {
    return ""
  }

  const [title, ...rest] = notes
  const parts: string[] = [`**${title.replace(/[：:]$/, "")}**`]
  if (rest.length > 0) {
    parts.push(rest.map((line) => `- ${line}`).join("\n"))
  }
  return parts.join("\n\n")
}

function rowsToMarkdownTable(rows: string[][]): string {
  const normalizedRows = padRows(trimTrailingEmptyCells(rows))
  if (normalizedRows.length === 0) {
    return "_表格为空_"
  }

  const [header, ...body] = normalizedRows
  const headerLine = `| ${header.map(escapeTableCell).join(" | ")} |`
  const separatorLine = `| ${header.map(() => "---").join(" | ")} |`
  const bodyLines = body.map((row) => `| ${row.map(escapeTableCell).join(" | ")} |`)

  return [headerLine, separatorLine, ...bodyLines].join("\n")
}

export function workbookBufferToMarkdown(buffer: Buffer): string {
  const workbook = XLSX.read(buffer, { type: "buffer" })
  const markdownSections: string[] = []

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName]
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: false,
    }) as string[][]
    const { notes, tableRows } = extractLeadingNotes(rows)
    const noteMarkdown = notesToMarkdown(notes)
    const tableMarkdown = rowsToMarkdownTable(tableRows)
    markdownSections.push(
      [`**工作表：${sheetName}**`, noteMarkdown, tableMarkdown].filter(Boolean).join("\n\n"),
    )
  }

  return markdownSections.join("\n\n")
}
