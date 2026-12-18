import { useEffect, useRef, useState } from "react"
import {
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  FileUp,
  Globe,
  Loader2,
  Send,
  Sparkles,
  X,
} from "lucide-react"
import { api } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LearningLoader } from "@/components/ui/learning-loader"
import { MarkdownRenderer } from "@/components/ui/markdown-renderer"

const SUGGESTIONS = [
  "What are the four Coffman conditions for deadlock?",
  "Explain the ACID properties of a transaction",
  "Compare BFS and DFS with time complexity",
  "How does TCP congestion control work?",
]

function confidenceTone(confidence) {
  if (confidence >= 75) return { label: "Strong RAG match", color: "text-accent-foreground", bar: "bg-accent" }
  if (confidence >= 45) return { label: "Relevant context found", color: "text-primary", bar: "bg-primary" }
  return { label: "General / Web synthesis", color: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500" }
}

function ConfidenceBar({ confidence }) {
  const tone = confidenceTone(confidence)
  return (
    <div className="mt-4">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className={`font-medium ${tone.color}`}>{tone.label}</span>
        <span className="font-mono text-muted-foreground">{confidence}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full transition-all ${tone.bar}`} style={{ width: `${confidence}%` }} />
      </div>
    </div>
  )
}

function AgentTracePanel({ agentTrace }) {
  const [open, setOpen] = useState(false)
  if (!agentTrace?.length) return null

  const totalMs = agentTrace.reduce((sum, step) => sum + (step.durationMs || 0), 0)

  return (
    <div className="mb-3 rounded-xl border border-border/80 bg-background/60">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        <span className="flex items-center gap-2">
          <Bot className="size-3.5 text-primary" />
          <span>Multi-Agent Pipeline ({agentTrace.length} agents · {totalMs} ms)</span>
        </span>
        {open ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
      </button>
      {open && (
        <div className="space-y-1.5 border-t border-border/60 px-3 py-2.5 text-xs">
          {agentTrace.map((step, idx) => (
            <div key={idx} className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="font-semibold text-foreground">{step.agent}: </span>
                <span className="text-muted-foreground">{step.summary}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                {step.status === "skipped" ? "skipped" : `${step.durationMs}ms`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Sources({ sources }) {
  if (!sources?.length) return null
  return (
    <div className="mt-4 space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <FileText className="size-3.5" />
        PDF &amp; Note Excerpts
      </p>
      {sources.map((source, index) => (
        <div key={source.id || index} className="flex items-start gap-3 rounded-lg border border-border bg-muted/40 p-3">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
            {index + 1}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-sm font-medium">{source.title}</span>
              <Badge variant="secondary" className="text-[10px]">{source.subject}</Badge>
              <span className="text-xs text-muted-foreground">Page / Section {source.page}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{source.snippet}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

function WebSources({ webSources }) {
  if (!webSources?.length) return null
  return (
    <div className="mt-4 space-y-2">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Globe className="size-3.5" />
        Web Sources
      </p>
      {webSources.map((item, index) => (
        <a
          key={item.id || index}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-3 transition-colors hover:border-primary/40 hover:bg-primary/5"
        >
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
            W{index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
              <span className="truncate">{item.title}</span>
              <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.snippet}</p>
          </div>
        </a>
      ))}
    </div>
  )
}

function CopyAnswerButton({ text }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border bg-background/80 px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
      title="Copy full answer"
    >
      {copied ? <Check className="size-3 text-emerald-500" /> : <Copy className="size-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  )
}

export function DoubtSolver({ onNavigate }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")
  const [isBusy, setIsBusy] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState("")
  const [uploadNotice, setUploadNotice] = useState("")
  const [failedQuestion, setFailedQuestion] = useState("")
  const [resources, setResources] = useState([])
  const [selectedResourceId, setSelectedResourceId] = useState("")
  const [includeWeb, setIncludeWeb] = useState(true)
  const composingRef = useRef(false)
  const fileInputRef = useRef(null)
  const messagesEndRef = useRef(null)

  useEffect(() => {
    let active = true
    api.student
      .getResources()
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setResources(res.data)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isBusy])

  const selectedResource = resources.find((item) => item.id === selectedResourceId) || null

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    if (!/\.(pdf|txt|md)$/i.test(file.name)) {
      setError("Please upload a .pdf, .txt, or .md file.")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be under 10 MB.")
      return
    }

    setIsUploading(true)
    setError("")
    setUploadNotice("")
    try {
      const response = await api.doubtSolver.uploadPdf(file, "Uploaded PDF")
      const { resource, chunksIndexed, vectorStore } = response?.data || {}
      if (!resource) {
        throw new Error("Upload succeeded on the network, but the backend returned an empty response. Make sure the backend server is running.")
      }
      setResources((prev) => [resource, ...prev.filter((item) => item.id !== resource.id)])
      setSelectedResourceId(resource.id)
      const storeLabel = vectorStore === "pinecone" ? "Pinecone Vector DB" : "Vector RAG Index"
      setUploadNotice(`Indexed "${resource.title}" (${chunksIndexed} chunks in ${storeLabel}). Ask any question below!`)
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload and index file.")
    } finally {
      setIsUploading(false)
    }
  }

  async function submit(text) {
    const trimmed = text.trim()
    if (!trimmed || isBusy) return

    const historyPayload = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.text,
    }))

    setMessages((current) => [...current, { id: `${Date.now()}-user`, role: "user", text: trimmed }])
    setInput("")
    setError("")
    setFailedQuestion("")
    setIsBusy(true)

    try {
      const response = await api.doubtSolver.ask(trimmed, {
        resourceId: selectedResourceId || undefined,
        includeWeb,
        messages: [...historyPayload, { role: "user", content: trimmed }],
      })
      const answer = response.data
      setMessages((current) => [
        ...current,
        {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          text: answer.answer,
          metadata: answer,
        },
      ])
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not answer your question.")
      setFailedQuestion(trimmed)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Sparkles className="size-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-semibold">Multi-Agent PDF &amp; Web AI Solver</h1>
            <p className="text-sm text-muted-foreground">
              Planner, Pinecone PDF Vector, Web Research &amp; Synthesizer agents answer in structured Markdown.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,application/pdf,text/plain"
            className="sr-only"
            disabled={isUploading}
            onChange={handleFileUpload}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="gap-1.5 cursor-pointer"
          >
            {isUploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
            {isUploading ? "Indexing PDF…" : "Upload PDF"}
          </Button>

          <select
            aria-label="Filter by PDF or note"
            value={selectedResourceId}
            onChange={(e) => setSelectedResourceId(e.target.value)}
            className="h-9 max-w-[220px] rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground outline-none focus:border-primary"
          >
            <option value="">All notes &amp; PDFs ({resources.length})</option>
            {resources.map((res) => (
              <option key={res.id} value={res.id}>
                {res.type === "PDF" ? "PDF: " : ""}{res.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {uploadNotice && (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0" />
            {uploadNotice}
          </span>
          <button type="button" onClick={() => setUploadNotice("")} aria-label="Dismiss notice">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      <div className="flex-1 space-y-6 overflow-y-auto rounded-2xl border border-border bg-card p-4 md:p-6">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10">
              <BookOpen className="size-7 text-primary" />
            </div>
            <h2 className="mt-4 text-base font-semibold">
              {selectedResource ? `Ask about "${selectedResource.title}"` : "Ask anything from your PDF or the web"}
            </h2>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Four specialized agents coordinate to search your uploaded PDFs in Pinecone Vector DB and live web sources, then synthesize a structured response.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="gap-2 cursor-pointer"
              >
                <FileUp className="size-4" />
                {isUploading ? "Uploading PDF…" : "Upload a PDF to start"}
              </Button>
            </div>
            <div className="mt-6 grid w-full max-w-2xl gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => submit(question)}
                  className="cursor-pointer rounded-xl border border-border bg-muted/40 p-3 text-left text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-primary-foreground shadow-sm">
                  {message.text}
                </div>
              </div>
            ) : (
              <div key={message.id} className="flex gap-3">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                  <Sparkles className="size-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="rounded-2xl rounded-tl-sm border border-border bg-muted/25 px-4 py-3.5 shadow-xs md:px-5">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="secondary">
                          {message.metadata?.mode === "multi-agent-openai" || message.metadata?.mode === "openai-rag"
                            ? "Multi-Agent AI"
                            : "Multi-Agent RAG"}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {message.metadata?.vectorBackend === "pinecone" ? "Pinecone Vector DB" : "Vector Index"}
                        </Badge>
                        {message.metadata?.webSources?.length > 0 && (
                          <Badge variant="outline" className="text-[10px]">
                            + Web Search
                          </Badge>
                        )}
                      </div>
                      <CopyAnswerButton text={message.text} />
                    </div>

                    <AgentTracePanel agentTrace={message.metadata?.agentTrace} />

                    <MarkdownRenderer content={message.text} />

                    {typeof message.metadata?.confidence === "number" && (
                      <ConfidenceBar confidence={message.metadata.confidence} />
                    )}

                    <Sources sources={message.metadata?.sources} />
                    <WebSources webSources={message.metadata?.webSources} />

                    {message.metadata?.followUps?.length > 0 && (
                      <div className="mt-4 border-t border-border/60 pt-3">
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Suggested follow-ups
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {message.metadata.followUps.map((followUp) => (
                            <button
                              key={followUp}
                              type="button"
                              disabled={isBusy}
                              onClick={() => submit(followUp)}
                              className="cursor-pointer rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50"
                            >
                              {followUp}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ),
          )
        )}
        {isBusy && (
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-accent/20 text-primary">
              <Sparkles className="size-4" />
            </div>
            <div className="rounded-2xl border border-border bg-muted/30 px-4 py-3">
              <LearningLoader label="Running Planner, Pinecone PDF & Web Research agents…" />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2 text-sm text-destructive"
        >
          <span>{error}</span>
          {failedQuestion && (
            <Button size="sm" variant="outline" onClick={() => submit(failedQuestion)} disabled={isBusy}>
              Retry
            </Button>
          )}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          submit(input)
        }}
        className="mt-3"
      >
        <div className="flex items-end gap-2 rounded-xl border border-border bg-card p-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading}
            title="Upload PDF or text notes"
            aria-label="Upload PDF or text notes"
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
          >
            {isUploading ? <Loader2 className="size-4 animate-spin" /> : <FileUp className="size-4" />}
          </button>

          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onCompositionStart={() => {
              composingRef.current = true
            }}
            onCompositionEnd={() => {
              composingRef.current = false
            }}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !composingRef.current &&
                !event.nativeEvent.isComposing &&
                event.keyCode !== 229
              ) {
                event.preventDefault()
                submit(input)
              }
            }}
            rows={1}
            maxLength={1500}
            placeholder={
              selectedResource
                ? `Ask a question from "${selectedResource.title}"…`
                : "Ask any question from your uploaded PDF, notes, or the web…"
            }
            className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
          />

          <button
            type="button"
            onClick={() => setIncludeWeb((prev) => !prev)}
            aria-pressed={includeWeb}
            title={includeWeb ? "Web search enabled" : "Web search disabled (PDF/notes only)"}
            className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
              includeWeb
                ? "border-primary/40 bg-primary/10 text-primary"
                : "border-border bg-muted/40 text-muted-foreground"
            }`}
          >
            <Globe className="size-3.5" />
            <span className="hidden sm:inline">Web</span>
          </button>

          <Button type="submit" size="sm" disabled={!input.trim() || isBusy} aria-label="Send question">
            {isBusy ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </Button>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-2 text-[11px] text-muted-foreground">
          <span>
            Supports `.pdf`, `.txt`, and `.md` up to 10 MB.{" "}
            {selectedResource ? (
              <button
                type="button"
                onClick={() => setSelectedResourceId("")}
                className="font-medium text-primary hover:underline"
              >
                Clear PDF filter ({selectedResource.title})
              </button>
            ) : (
              "Multi-agent search across all notes + web."
            )}
          </span>
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 text-xs"
            onClick={() => onNavigate?.("Knowledge Base")}
          >
            Open Knowledge Base
          </Button>
        </div>
      </form>
    </div>
  )
}
