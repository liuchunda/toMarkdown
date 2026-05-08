import TurndownService from "turndown"

interface HtmlToMarkdownOptions {
  expectFragment?: boolean
}

function shouldPreserveVisualImage(node: any): boolean {
  if (!node?.getAttribute) {
    return false
  }

  const width = node.getAttribute("width")
  const height = node.getAttribute("height")
  const align = node.getAttribute("align")
  const style = node.getAttribute("style")
  const className = node.getAttribute("class")
  const parentName = node.parentNode?.nodeName?.toLowerCase?.()

  return Boolean(
    width ||
      height ||
      align ||
      style ||
      className ||
      parentName === "picture" ||
      parentName === "a",
  )
}

function collapseBlankLines(value: string): string {
  return value.replace(/\n{3,}/g, "\n\n")
}

function cleanLinkText(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}

function escapeMarkdownLinkText(value: string): string {
  return value.replace(/([\[\]])/g, "\\$1")
}

function unwrapGoogleRedirect(href: string): string {
  if (!/^https?:\/\//i.test(href) && !href.startsWith("/url?")) {
    return href
  }

  try {
    const base = href.startsWith("/url?") ? `https://www.google.com${href}` : href
    const url = new URL(base)
    if (url.hostname.includes("google.") && url.pathname === "/url") {
      return url.searchParams.get("q") || url.searchParams.get("url") || href
    }
  } catch {
    return href
  }

  return href
}

function normalizeHref(href: string): string {
  return unwrapGoogleRedirect(href.trim())
}

function stripNonContent(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
}

export function htmlToMarkdown(
  source: string,
  options: HtmlToMarkdownOptions = {},
): { markdown: string; warnings: string[] } {
  const warnings: string[] = []
  if (!options.expectFragment && !/<(main|article|body)\b/i.test(source)) {
    warnings.push("HTML 中没有明显的正文容器，输出中可能混入非正文内容。")
  }

  const turndown = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "*",
    strongDelimiter: "**",
    linkStyle: "inlined",
  })

  turndown.remove(["script", "style", "noscript"])
  turndown.keep(["picture", "source", "details", "summary", "sub", "sup"])

  turndown.addRule("alignedParagraph", {
    filter(node: any) {
      return node.nodeName === "P" && Boolean(node.getAttribute?.("align"))
    },
    replacement(_content: string, node: any) {
      return `\n\n${node.outerHTML}\n\n`
    },
  })

  turndown.addRule("visualImage", {
    filter(node: any) {
      return node.nodeName === "IMG"
    },
    replacement(_content: string, node: any) {
      const alt = node.getAttribute?.("alt") || ""
      const src = node.getAttribute?.("src") || ""
      if (!src) {
        return ""
      }

      if (shouldPreserveVisualImage(node)) {
        return node.outerHTML
      }

      return `![${alt}](${src})`
    },
  })

  turndown.addRule("betterLinks", {
    filter(node: any) {
      return node.nodeName === "A"
    },
    replacement(content: string, node: any) {
      const rawHref = node.getAttribute?.("href") || ""
      const href = normalizeHref(rawHref)
      const text = cleanLinkText(content || "")

      if (!href) {
        return text
      }

      if (/<(?:img|picture|table)\b/i.test(node.innerHTML || "")) {
        return node.outerHTML
      }

      if (!text) {
        return `<${href}>`
      }

      if (text === href) {
        return `<${href}>`
      }

      return `[${escapeMarkdownLinkText(text)}](${href})`
    },
  })

  turndown.addRule("tableAsHtml", {
    filter: ["table"],
    replacement(_content: string, node: any) {
      return `\n\n${node.outerHTML}\n\n`
    },
  })

  turndown.addRule("figureBlock", {
    filter: ["figure"],
    replacement(_content: string, node: any) {
      return `\n\n${node.outerHTML}\n\n`
    },
  })

  return {
    markdown: collapseBlankLines(turndown.turndown(stripNonContent(source))).trim(),
    warnings,
  }
}
