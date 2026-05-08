export type InputType = "text" | "file"

export type DetectedFormat =
  | "text"
  | "txt"
  | "md"
  | "html"
  | "json"
  | "yaml"
  | "csv"
  | "docx"
  | "xlsx"
  | "xls"

export type ConversionMode =
  | "plain-text"
  | "markdown-normalize"
  | "html"
  | "structured-data"
  | "docx"
  | "excel"

export type ErrorCode =
  | "UNSUPPORTED_FORMAT"
  | "OUTPUT_PATH_REQUIRED"
  | "FILE_NOT_FOUND"
  | "READ_FAILED"
  | "BOOTSTRAP_FAILED"
  | "PARSE_FAILED"
  | "CONVERT_FAILED"
  | "WRITE_FAILED"

export interface ConvertRequest {
  inputType: InputType
  source: string
  mode?: "auto" | "general" | "meeting" | "spec" | "notes"
  outputPath?: string
  overwrite?: boolean
}

export interface ConvertMetadata {
  title?: string
  sourceFile?: string
  lineCount?: number
  tableCount?: number
}

export interface ConvertSuccess {
  ok: true
  inputType: InputType
  detectedFormat: DetectedFormat
  conversionMode: ConversionMode
  outputPath: string
  warnings: string[]
  metadata: ConvertMetadata
}

export interface ConvertFailure {
  ok: false
  errorCode: ErrorCode
  message: string
  warnings: string[]
}

export type ConvertResult = ConvertSuccess | ConvertFailure

export interface ClassifiedInput {
  inputType: InputType
  detectedFormat: DetectedFormat
  conversionMode: ConversionMode
  sourcePath?: string
  rawText?: string
}

export interface DoctorResult {
  ok: boolean
  warnings: string[]
  missingPackages: string[]
  missingPaths: string[]
}

export interface RenderSection {
  heading?: string
  blocks: RenderBlock[]
}

export type RenderBlock =
  | { type: "paragraph"; value: string }
  | { type: "list"; items: string[] }
  | { type: "ordered-list"; items: string[] }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "code"; value: string; language?: string }
  | { type: "kv"; entries: Array<{ key: string; value: string }> }

export interface RenderDocument {
  title?: string
  sections: RenderSection[]
}
