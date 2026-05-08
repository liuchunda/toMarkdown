import path from "path"
import { execFile } from "child_process"
import type { DoctorResult } from "./types"

export interface BootstrapResult {
  ok: boolean
  actions: string[]
  message?: string
}

function runCommand(command: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    execFile(command, args, { cwd }, (error) => {
      if (error) {
        reject(error)
        return
      }
      resolve()
    })
  })
}

export async function bootstrapFromDoctor(result: DoctorResult): Promise<BootstrapResult> {
  const actions: string[] = []

  if (result.ok) {
    return { ok: true, actions }
  }

  if (result.missingPaths.length > 0) {
    return {
      ok: false,
      actions,
      message: `缺少必要路径：${result.missingPaths.join(", ")}`,
    }
  }

  if (result.missingPackages.length > 0) {
    const skillRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")
    actions.push(`npm install`)
    try {
      await runCommand("npm", ["install"], skillRoot)
      return {
        ok: true,
        actions,
        message: `已安装所需依赖：${result.missingPackages.join(", ")}`,
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      return {
        ok: false,
        actions,
        message: `缺少依赖：${result.missingPackages.join(", ")}。自动安装失败：${message}`,
      }
    }
  }

  return {
    ok: false,
    actions,
    message: "自动准备运行环境失败，原因未知。",
  }
}
