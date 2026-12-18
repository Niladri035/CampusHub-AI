import { useState } from "react"
import { Check, Copy } from "lucide-react"

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 text-slate-100 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-3.5 py-1.5 text-[11px] font-medium text-slate-400">
        <span className="uppercase tracking-wider">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        >
          {copied ? <Check className="size-3 text-emerald-400" /> : <Copy className="size-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 text-xs leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(url)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

function renderInline(text, keyPrefix = "inline") {
  const pattern = /(\[[^\]]+\]\([^)]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[W?\d+\])/g
  const parts = String(text || "").split(pattern)

  return parts.map((part, idx) => {
    const key = `${keyPrefix}-${idx}`
    if (!part) return null

    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (linkMatch) {
      const [, label, href] = linkMatch
      if (isSafeHttpUrl(href)) {
        return (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
          >
            {label}
          </a>
        )
      }
      return <span key={key}>{label}</span>
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={key}
          className="rounded-md border border-border/70 bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={key} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      )
    }

    if (/^\[W?\d+\]$/.test(part)) {
      const isWeb = part.startsWith("[W")
      return (
        <span
          key={key}
          className={`mx-0.5 inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
            isWeb
              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "bg-primary/15 text-primary"
          }`}
        >
          {part}
        </span>
      )
    }

    return <span key={key}>{part}</span>
  })
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim())
}

function isTableDivider(line) {
  const trimmed = line.trim()
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed)
}

function renderBlocks(markdownText, blockPrefix) {
  const lines = String(markdownText || "").replace(/\r\n/g, "\n").split("\n")
  const elements = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    if (/^---+$/.test(trimmed)) {
      elements.push(<hr key={`${blockPrefix}-hr-${i}`} className="my-3 border-border" />)
      i += 1
      continue
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (headingMatch) {
      const level = headingMatch[1].length
      const content = headingMatch[2]
      if (level === 1) {
        elements.push(
          <h2 key={`${blockPrefix}-h1-${i}`} className="mt-4 mb-2 font-display text-base font-bold text-foreground first:mt-0">
            {renderInline(content, `${blockPrefix}-h1-${i}`)}
          </h2>,
        )
      } else if (level === 2) {
        elements.push(
          <h3 key={`${blockPrefix}-h2-${i}`} className="mt-4 mb-1.5 font-display text-[15px] font-bold text-foreground first:mt-0">
            {renderInline(content, `${blockPrefix}-h2-${i}`)}
          </h3>,
        )
      } else {
        elements.push(
          <h4 key={`${blockPrefix}-h3-${i}`} className="mt-3 mb-1 text-sm font-semibold text-foreground first:mt-0">
            {renderInline(content, `${blockPrefix}-h3-${i}`)}
          </h4>,
        )
      }
      i += 1
      continue
    }

    // Markdown Table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = parseTableRow(lines[i])
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(parseTableRow(lines[i]))
        i += 1
      }
      elements.push(
        <div key={`${blockPrefix}-tbl-${i}`} className="my-3 overflow-x-auto rounded-xl border border-border">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-muted/70 text-foreground">
              <tr>
                {headers.map((header, idx) => (
                  <th key={idx} className="border-b border-border px-3 py-2 font-semibold">
                    {renderInline(header, `${blockPrefix}-th-${i}-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60 bg-card/60">
              {rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-muted/30">
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3 py-2 align-top text-muted-foreground">
                      {renderInline(row[cIdx] || "", `${blockPrefix}-td-${i}-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      )
      continue
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines = []
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ""))
        i += 1
      }
      elements.push(
        <blockquote
          key={`${blockPrefix}-bq-${i}`}
          className="my-2.5 border-l-2 border-primary/60 bg-primary/5 py-1.5 pl-3 pr-2 text-sm italic text-muted-foreground"
        >
          {renderInline(quoteLines.join(" "), `${blockPrefix}-bq-${i}`)}
        </blockquote>,
      )
      continue
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ""))
        i += 1
      }
      elements.push(
        <ul key={`${blockPrefix}-ul-${i}`} className="my-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/90">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `${blockPrefix}-ul-${i}-${idx}`)}</li>
          ))}
        </ul>,
      )
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""))
        i += 1
      }
      elements.push(
        <ol key={`${blockPrefix}-ol-${i}`} className="my-2 list-decimal space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/90">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item, `${blockPrefix}-ol-${i}-${idx}`)}</li>
          ))}
        </ol>,
      )
      continue
    }

    // Paragraph
    const paraLines = []
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{1,3}\s+|[-*•]\s+|\d+\.\s+|>\s?|---+)/.test(lines[i].trim()) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim())
      i += 1
    }
    if (paraLines.length > 0) {
      elements.push(
        <p key={`${blockPrefix}-p-${i}`} className="my-2 text-sm leading-relaxed text-foreground/90 first:mt-0 last:mb-0">
          {renderInline(paraLines.join(" "), `${blockPrefix}-p-${i}`)}
        </p>,
      )
    } else {
      i += 1
    }
  }

  return elements
}

export function MarkdownRenderer({ content }) {
  const source = String(content || "")
  const segments = source.split(/(```[a-zA-Z0-9_-]*\n[\s\S]*?```)/g)

  return (
    <div className="space-y-1">
      {segments.map((segment, index) => {
        if (!segment) return null
        const codeMatch = segment.match(/^```([a-zA-Z0-9_-]*)\n([\s\S]*?)```$/)
        if (codeMatch) {
          return <CodeBlock key={`code-${index}`} language={codeMatch[1]} code={codeMatch[2].replace(/\n$/, "")} />
        }
        return <div key={`txt-${index}`}>{renderBlocks(segment, `seg-${index}`)}</div>
      })}
    </div>
  )
}
