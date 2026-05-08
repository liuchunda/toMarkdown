declare module "fs" {
  const value: any
  export default value
}

declare module "fs/promises" {
  const value: any
  export default value
}

declare module "path" {
  const value: any
  export default value
}

declare module "child_process" {
  export function execFile(
    file: string,
    args: string[],
    options: any,
    callback: (error: any, stdout: string, stderr: string) => void,
  ): void
}

declare module "turndown" {
  const value: any
  export default value
}

declare module "mammoth" {
  const value: any
  export default value
}

declare module "jszip" {
  const value: any
  export default value
}

declare module "xlsx" {
  const value: any
  export default value
}

declare module "yaml" {
  export function parse(source: string): any
}

declare module "csv-parse/sync" {
  export function parse(source: string, options?: any): any
}

declare const process: {
  cwd(): string
  argv: string[]
  exitCode?: number
  stdout: {
    write(message: string): void
  }
  stderr: {
    write(message: string): void
  }
}
