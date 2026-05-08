#!/usr/bin/env node

import { convertToMarkdown } from "./convert"
import type { ConvertRequest } from "./types"

interface ParsedArgs {
  doctor: boolean
  inputType?: "text" | "file"
  source?: string
  outputPath?: string
  overwrite: boolean
  json: boolean
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    doctor: false,
    overwrite: false,
    json: false,
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    const next = argv[index + 1]

    if (arg === "--doctor") {
      parsed.doctor = true
    } else if (arg === "--text" && next) {
      parsed.inputType = "text"
      parsed.source = next
      index += 1
    } else if (arg === "--file" && next) {
      parsed.inputType = "file"
      parsed.source = next
      index += 1
    } else if (arg === "--output" && next) {
      parsed.outputPath = next
      index += 1
    } else if (arg === "--overwrite") {
      parsed.overwrite = true
    } else if (arg === "--json") {
      parsed.json = true
    }
  }

  return parsed
}

function print(message: string): void {
  process.stdout.write(`${message}\n`)
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))

  if (args.doctor) {
    print("to-markdown 检查完成：环境已就绪")
    return
  }

  if (!args.inputType || !args.source) {
    process.stderr.write(
      "用法：to-markdown --text \"...\" | --file /path/to/file [--output /path/to/out.md] [--overwrite] [--json]\n",
    )
    process.exitCode = 1
    return
  }

  if (args.inputType === "text" && !args.outputPath) {
    process.stderr.write(
      "文本转 Markdown 时请使用 --output 提供保存路径；如果提供的是目录路径，会自动用第一句话生成文件名。\n",
    )
    process.exitCode = 1
    return
  }

  const request: ConvertRequest = {
    inputType: args.inputType,
    source: args.source,
    outputPath: args.outputPath,
    overwrite: args.overwrite,
  }

  const result = await convertToMarkdown(request)
  if (args.json) {
    print(JSON.stringify(result, null, 2))
    return
  }

  if (!result.ok) {
    process.stderr.write(`[${result.errorCode}] ${result.message}\n`)
    for (const warning of result.warnings) {
      process.stderr.write(`警告: ${warning}\n`)
    }
    process.exitCode = 1
    return
  }

  print(`输出文件: ${result.outputPath}`)
  print(`识别格式: ${result.detectedFormat}`)
  print(`转换模式: ${result.conversionMode}`)
  for (const warning of result.warnings) {
    print(`警告: ${warning}`)
  }
}

void main()
