import fs from "fs"
import path from "path"
import type { ClassifiedInput, DoctorResult } from "./types"

const PACKAGE_REQUIREMENTS: Record<string, string[]> = {
  html: ["turndown"],
  json: [],
  yaml: ["yaml"],
  csv: ["csv-parse"],
  docx: ["mammoth", "jszip", "xlsx", "turndown"],
  xlsx: ["xlsx"],
  xls: ["xlsx"],
  md: [],
  txt: [],
  text: [],
}

export function runDoctor(classified: ClassifiedInput): DoctorResult {
  const warnings: string[] = []
  const missingPackages: string[] = []

  const skillRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")
  const nodeModulesRoot = path.join(skillRoot, "node_modules")

  const packages = PACKAGE_REQUIREMENTS[classified.detectedFormat] ?? []
  for (const packageName of packages) {
    const packageDir = path.join(nodeModulesRoot, packageName)
    if (!fs.existsSync(packageDir)) {
      missingPackages.push(packageName)
    }
  }

  if (classified.detectedFormat === "docx") {
    warnings.push("DOCX 转换会经过 HTML 中转，复杂版式可能会被简化。")
  }

  return {
    ok: missingPackages.length === 0,
    warnings,
    missingPackages,
    missingPaths: [],
  }
}
