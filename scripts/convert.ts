import fs from "fs/promises"
import path from "path"
import { classifyFileInput, classifyTextInput } from "./classify-input"
import { bootstrapFromDoctor } from "./bootstrap"
import { runDoctor } from "./doctor"
import { docxToMarkdown } from "./docx-to-markdown"
import { excelToMarkdown } from "./excel-to-markdown"
import { htmlToMarkdown } from "./html-to-markdown"
import { normalizeMarkdown } from "./normalize-markdown"
import { renderMarkdown } from "./render-markdown"
import { csvToDocument, jsonToDocument, yamlToDocument } from "./structured-data-to-document"
import { textToDocument } from "./text-to-document"
import type { ConvertRequest, ConvertResult, RenderDocument } from "./types"

function basenameWithoutExtension(filePath: string): string {
  return path.basename(filePath, path.extname(filePath))
}

async function ensureUniqueOutputPath(outputPath: string, overwrite = false): Promise<string> {
  if (overwrite) {
    return outputPath
  }

  let candidate = outputPath
  let index = 1
  while (true) {
    try {
      await fs.access(candidate)
      candidate = path.join(
        path.dirname(outputPath),
        `${path.basename(outputPath, ".md")}-${index}.md`,
      )
      index += 1
    } catch {
      return candidate
    }
  }
}

function getDefaultCwd(): string {
  return typeof process !== "undefined" ? process.cwd() : "."
}

function documentToMarkdown(document: RenderDocument): string {
  return normalizeMarkdown(renderMarkdown(document))
}

function sanitizeFilenameSegment(value: string): string {
  const sanitized = value
    .replace(/[\\/:*?"<>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[。！？.!?]+$/u, "")
    .replace(/[. ]+$/g, "")

  return sanitized || "converted"
}

function pickFirstSentence(text: string): string {
  const normalized = text.replace(/\\n/g, "\n").replace(/\r\n?/g, "\n").trim()
  if (!normalized) {
    return "converted"
  }

  const firstLine = normalized.split("\n").find((line) => line.trim())?.trim() ?? normalized
  const sentenceMatch = firstLine.match(/^(.{1,80}?[。！？.!?])(?:\s|$)/u)
  const sentence = sentenceMatch?.[1] ?? firstLine.slice(0, 40)
  return sanitizeFilenameSegment(sentence)
}

async function resolveTextOutputPath(text: string, outputPath: string): Promise<string> {
  const resolved = path.resolve(getDefaultCwd(), outputPath)

  if (/[\\/]$/.test(outputPath)) {
    return path.join(resolved, `${pickFirstSentence(text)}.md`)
  }

  try {
    const stats = await fs.stat(resolved)
    if (stats.isDirectory()) {
      return path.join(resolved, `${pickFirstSentence(text)}.md`)
    }
  } catch {
    return resolved
  }

  return resolved
}

export async function convertToMarkdown(request: ConvertRequest): Promise<ConvertResult> {
  const classified =
    request.inputType === "text"
      ? classifyTextInput(request.source)
      : classifyFileInput(request.source)

  if (!classified) {
    return {
      ok: false,
      errorCode: "UNSUPPORTED_FORMAT",
      message: `暂不支持这个输入格式：${request.source}`,
      warnings: [],
    }
  }

  const doctor = runDoctor(classified)
  const bootstrap = await bootstrapFromDoctor(doctor)
  if (!bootstrap.ok) {
      return {
        ok: false,
        errorCode: "BOOTSTRAP_FAILED",
        message: bootstrap.message ?? "自动准备运行环境失败。",
        warnings: doctor.warnings,
      }
  }

  try {
    let markdown = ""
    let outputPath = request.outputPath
    let metadataTitle: string | undefined
    const warnings = [...doctor.warnings]

    if (classified.inputType === "text") {
      const rawText = classified.rawText ?? ""
      if (!outputPath) {
        return {
          ok: false,
          errorCode: "OUTPUT_PATH_REQUIRED",
          message: "文本转 Markdown 时，请先提供保存路径。可以给出完整文件路径，或给出目录路径后自动使用第一句话生成文件名。",
          warnings,
        }
      }
      markdown = documentToMarkdown(textToDocument(rawText))
      outputPath = await resolveTextOutputPath(rawText, outputPath)
    } else {
      const sourcePath = classified.sourcePath!
      metadataTitle = basenameWithoutExtension(sourcePath)

      switch (classified.detectedFormat) {
        case "txt": {
          const source = await fs.readFile(sourcePath, "utf8")
          markdown = documentToMarkdown(textToDocument(source, metadataTitle))
          break
        }
        case "md": {
          const source = await fs.readFile(sourcePath, "utf8")
          markdown = normalizeMarkdown(source)
          break
        }
        case "html": {
          const source = await fs.readFile(sourcePath, "utf8")
          const htmlResult = htmlToMarkdown(source)
          markdown = normalizeMarkdown(htmlResult.markdown)
          warnings.push(...htmlResult.warnings)
          break
        }
        case "json":
        {
          const source = await fs.readFile(sourcePath, "utf8")
          markdown = documentToMarkdown(jsonToDocument(source, metadataTitle))
          break
        }
        case "yaml":
        {
          const source = await fs.readFile(sourcePath, "utf8")
          markdown = documentToMarkdown(yamlToDocument(source, metadataTitle))
          break
        }
        case "csv":
        {
          const source = await fs.readFile(sourcePath, "utf8")
          const csvResult = csvToDocument(source, metadataTitle)
          markdown = documentToMarkdown(csvResult.document)
          warnings.push(...csvResult.warnings)
          break
        }
        case "docx": {
          const docxResult = await docxToMarkdown(sourcePath)
          markdown = normalizeMarkdown(docxResult.markdown)
          warnings.push(...docxResult.warnings)
          break
        }
        case "xlsx":
        case "xls": {
          const excelResult = await excelToMarkdown(sourcePath)
          markdown = normalizeMarkdown(excelResult.markdown)
          warnings.push(...excelResult.warnings)
          break
        }
        default:
          return {
            ok: false,
            errorCode: "UNSUPPORTED_FORMAT",
            message: `当前还不支持识别结果为 ${classified.detectedFormat} 的文件。`,
            warnings,
          }
      }

      outputPath = outputPath ?? path.join(path.dirname(sourcePath), `${metadataTitle}.md`)
    }

    const finalOutputPath = await ensureUniqueOutputPath(outputPath!, request.overwrite)
    await fs.writeFile(finalOutputPath, markdown, "utf8")

    return {
      ok: true,
      inputType: classified.inputType,
      detectedFormat: classified.detectedFormat,
      conversionMode: classified.conversionMode,
      outputPath: finalOutputPath,
      warnings,
      metadata: {
        title: metadataTitle,
        sourceFile: classified.sourcePath,
        lineCount: markdown.split("\n").length,
      },
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return {
      ok: false,
      errorCode: request.inputType === "file" ? "READ_FAILED" : "CONVERT_FAILED",
      message: `转换失败：${message}`,
      warnings: doctor.warnings,
    }
  }
}
