import { useCallback, useEffect, useMemo, useState } from "react"
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Search,
  Star,
  Upload,
  X,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { api } from "@/lib/api"

const BASE_SUBJECTS = ["All", "DSA", "DBMS", "Operating Systems", "Computer Networks", "Mathematics"]
const subjectColors = {
  DSA: "bg-primary/10 text-primary",
  DBMS: "bg-accent/20 text-accent-foreground",
  "Operating Systems": "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  "Computer Networks": "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  Mathematics: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  "Uploaded PDF": "bg-sky-500/10 text-sky-600 dark:text-sky-400",
}

export function KnowledgeBaseView({ initialSearch = "" }) {
  const [resources, setResources] = useState([])
  const [search, setSearch] = useState(initialSearch)
  const [activeSubject, setActiveSubject] = useState("All")
  const [starredOnly, setStarredOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [uploadSubject, setUploadSubject] = useState("DSA")
  const [preview, setPreview] = useState(null)
  const [previewMode, setPreviewMode] = useState("pdf")
  const [previewLoading, setPreviewLoading] = useState(false)

  const subjects = useMemo(() => {
    const extra = resources
      .map((r) => r.subject)
      .filter((s) => s && !BASE_SUBJECTS.includes(s))
    return [...BASE_SUBJECTS, ...new Set(extra)]
  }, [resources])

  const loadResources = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getResources()
      setResources(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load notes.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadResources()
  }, [loadResources])

  useEffect(() => {
    setSearch(initialSearch)
  }, [initialSearch])

  useEffect(() => {
    return () => {
      if (preview?.pdfUrl) {
        URL.revokeObjectURL(preview.pdfUrl)
      }
    }
  }, [preview])

  const closePreview = () => {
    if (preview?.pdfUrl) {
      URL.revokeObjectURL(preview.pdfUrl)
    }
    setPreview(null)
  }

  const filtered = useMemo(() => resources.filter((resource) => {
    const text = `${resource.title} ${resource.subject}`.toLowerCase()
    return text.includes(search.toLowerCase()) &&
      (activeSubject === "All" || resource.subject === activeSubject) &&
      (!starredOnly || resource.starred)
  }), [resources, search, activeSubject, starredOnly])

  const toggleStar = async (resource) => {
    setError("")
    try {
      const response = await api.student.setResourceStarred(resource.id, !resource.starred)
      setResources((current) => current.map((item) => item.id === resource.id ? response.data : item))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update favorite.")
    }
  }

  const readUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (!/\.(pdf|txt|md)$/i.test(file.name)) {
      setError("Upload a .pdf, .txt, or Markdown .md file.")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File must be smaller than 10 MB.")
      return
    }
    setUploading(true)
    setError("")
    try {
      const response = await api.doubtSolver.uploadPdf(file, uploadSubject)
      const created = response?.data?.resource
      if (created) {
        setResources((current) => [created, ...current])
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Could not upload notes.")
    } finally {
      setUploading(false)
    }
  }

  const showPreview = async (resource) => {
    setPreviewLoading(true)
    setError("")
    try {
      const [textRes, pdfBlob] = await Promise.all([
        api.student.downloadResource(resource.id),
        resource.hasPdfFile ? api.student.fetchResourcePdfBlob(resource.id).catch(() => null) : Promise.resolve(null),
      ])

      const pdfUrl = pdfBlob ? URL.createObjectURL(pdfBlob) : null
      if (preview?.pdfUrl) {
        URL.revokeObjectURL(preview.pdfUrl)
      }
      setPreview({
        ...textRes.data,
        pdfUrl,
      })
      setPreviewMode(pdfUrl ? "pdf" : "text")
      setResources((current) =>
        current.map((item) =>
          item.id === resource.id ? { ...item, downloads: textRes.data.downloads } : item,
        ),
      )
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not preview notes.")
    } finally {
      setPreviewLoading(false)
    }
  }

  const openInBrowser = async (resource) => {
    setError("")
    if (preview?.id === resource.id && preview?.pdfUrl) {
      window.open(preview.pdfUrl, "_blank", "noopener,noreferrer")
      return
    }
    const popup = window.open("about:blank", "_blank")
    try {
      const rawBlob = await api.student.fetchResourcePdfBlob(resource.id, false)
      const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" })
      const url = URL.createObjectURL(pdfBlob)
      if (popup && !popup.closed) {
        popup.location.href = url
      } else {
        window.open(url, "_blank", "noopener,noreferrer")
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (requestError) {
      if (popup && !popup.closed) popup.close()
      setError(requestError instanceof Error ? requestError.message : "Could not open PDF in browser.")
    }
  }

  const download = async (resource) => {
    setError("")
    try {
      if (resource.hasPdfFile) {
        const rawBlob = await api.student.fetchResourcePdfBlob(resource.id, true)
        const pdfBlob = rawBlob.type === "application/pdf" ? rawBlob : new Blob([rawBlob], { type: "application/pdf" })
        const url = URL.createObjectURL(pdfBlob)
        const anchor = document.createElement("a")
        anchor.href = url
        anchor.download = resource.originalFileName || `${resource.title}.pdf`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        setTimeout(() => URL.revokeObjectURL(url), 60000)
        setResources((current) =>
          current.map((item) =>
            item.id === resource.id ? { ...item, downloads: (item.downloads || 0) + 1 } : item,
          ),
        )
        return
      }

      const response = await api.student.downloadResource(resource.id)
      const blob = new Blob([response.data.content], { type: "text/plain;charset=utf-8" })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `${resource.title}.txt`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
      setResources((current) =>
        current.map((item) =>
          item.id === resource.id ? { ...item, downloads: response.data.downloads } : item,
        ),
      )
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not download notes.")
    }
  }

  const indexedCount = resources.filter((resource) => resource.indexed).length
  const totalPages = resources.reduce((sum, resource) => sum + resource.pages, 0)

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <BookOpen className="size-5" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold">Knowledge base</h1>
            <p className="text-sm text-muted-foreground">
              {indexedCount} searchable notes · {totalPages} note sections
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Upload subject"
            className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            value={uploadSubject}
            onChange={(event) => setUploadSubject(event.target.value)}
          >
            {BASE_SUBJECTS.filter((subject) => subject !== "All").map((subject) => (
              <option key={subject}>{subject}</option>
            ))}
          </select>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Upload className="size-4" />
            {uploading ? "Uploading…" : "Upload PDF / Notes"}
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              className="sr-only"
              disabled={uploading}
              onChange={readUpload}
            />
          </label>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Uploaded PDFs, text, and Markdown notes are indexed into the vector RAG store and searchable by the AI Doubt Solver.
      </p>
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={loadResources}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {[
          { label: "Notes", value: resources.length, icon: FileText, tone: "text-primary bg-primary/10" },
          { label: "Indexed", value: indexedCount, icon: CheckCircle2, tone: "text-accent-foreground bg-accent/20" },
          { label: "Starred", value: resources.filter((resource) => resource.starred).length, icon: Star, tone: "text-amber-500 bg-amber-500/10" },
        ].map((item) => (
          <Card key={item.label} className="p-4">
            <div className="flex items-center gap-3">
              <span className={`flex size-9 items-center justify-center rounded-xl ${item.tone}`}>
                <item.icon className="size-4" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="text-xl font-bold">{item.value}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search notes or subjects"
              className="pl-9"
            />
          </div>
          <Button variant={starredOnly ? "default" : "outline"} onClick={() => setStarredOnly((current) => !current)}>
            <Star className={`mr-2 size-4 ${starredOnly ? "fill-current" : ""}`} />
            Starred
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
            <Filter className="size-3.5" />
            Subject
          </span>
          {subjects.map((subject) => (
            <button
              key={subject}
              type="button"
              onClick={() => setActiveSubject(subject)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold ${
                activeSubject === subject ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}
            >
              {subject}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3" role="status" aria-label="Loading notes">
          {[1, 2, 3].map((item) => (
            <div key={item} className="skeleton-shimmer h-28 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((resource) => (
            <Card key={resource.id} className="interactive-card">
              <div className="flex flex-wrap items-start gap-4 p-4 sm:p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <FileText className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-bold">{resource.title}</h2>
                    <Badge className={`border-0 ${subjectColors[resource.subject] || "bg-muted text-muted-foreground"}`}>
                      {resource.subject}
                    </Badge>
                    <Badge variant="secondary">{resource.type}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {resource.pages} sections · {resource.size} · Added by {resource.uploadedBy}
                  </p>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Search index</span>
                    <span className="font-semibold text-accent-foreground">{resource.coverage}%</span>
                  </div>
                  <Progress value={resource.coverage} className="mt-1 h-1.5" />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                    <span className="text-xs text-muted-foreground">
                      {resource.downloads} downloads · {new Date(resource.updatedAt).toLocaleDateString()}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={resource.starred ? "Remove from starred" : "Add to starred"}
                        onClick={() => toggleStar(resource)}
                      >
                        <Star className={`size-4 ${resource.starred ? "fill-amber-400 text-amber-500" : ""}`} />
                      </Button>
                      <Button size="sm" variant="outline" disabled={previewLoading} onClick={() => showPreview(resource)}>
                        <Eye className="mr-1.5 size-3.5" />
                        {resource.hasPdfFile ? "View PDF" : "Preview"}
                      </Button>
                      {resource.hasPdfFile && (
                        <Button size="sm" variant="outline" onClick={() => openInBrowser(resource)}>
                          <ExternalLink className="mr-1.5 size-3.5" />
                          Open in Browser
                        </Button>
                      )}
                      <Button size="sm" onClick={() => download(resource)}>
                        <Download className="mr-1.5 size-3.5" />
                        {resource.hasPdfFile ? "Download PDF" : "Download"}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
          {!filtered.length && (
            <Card className="p-10 text-center">
              <BookOpen className="mx-auto size-9 text-muted-foreground/50" />
              <p className="mt-3 font-semibold">No notes found</p>
              <p className="mt-1 text-sm text-muted-foreground">Try a different filter or upload a PDF or text note.</p>
            </Card>
          )}
        </div>
      )}

      {preview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-xs sm:p-6"
          onClick={closePreview}
        >
          <Card
            className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="truncate font-bold text-foreground">{preview.title}</h2>
                  <Badge variant="secondary" className="text-[10px]">
                    {preview.type}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {preview.subject} · {preview.pages} page(s)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {preview.pdfUrl && (
                  <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPreviewMode("pdf")}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        previewMode === "pdf"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      PDF View
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode("text")}
                      className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                        previewMode === "text"
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Extracted Text
                    </button>
                  </div>
                )}

                {preview.pdfUrl && (
                  <Button size="sm" variant="outline" onClick={() => openInBrowser(preview)}>
                    <ExternalLink className="mr-1.5 size-3.5" />
                    <span className="hidden sm:inline">Open in Browser</span>
                  </Button>
                )}

                <Button size="sm" variant="outline" onClick={() => download(preview)}>
                  <Download className="mr-1.5 size-3.5" />
                  {preview.pdfUrl ? "Download PDF" : "Download"}
                </Button>

                <Button size="icon" variant="ghost" aria-label="Close preview" onClick={closePreview}>
                  <X className="size-4" />
                </Button>
              </div>
            </div>

            {preview.pdfUrl && previewMode === "pdf" ? (
              <div className="flex-1 bg-slate-900/95">
                <iframe
                  src={`${preview.pdfUrl}#toolbar=1&navpanes=1&scrollbar=1&view=FitH`}
                  title={preview.title}
                  className="h-[78vh] w-full border-0"
                />
              </div>
            ) : (
              <div className="flex-1 overflow-auto bg-muted/20 p-4 sm:p-6">
                {preview.type === "PDF" && !preview.pdfUrl && (
                  <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-700 dark:text-amber-300">
                    Showing extracted text for this PDF. Re-upload the PDF if you want the full embedded PDF viewer.
                  </div>
                )}
                <div className="space-y-4">
                  {String(preview.content || "")
                    .split(/\n\s*\n/)
                    .filter(Boolean)
                    .map((section, idx) => (
                      <div key={idx} className="rounded-xl border border-border bg-card p-4 shadow-xs">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Section / Page {idx + 1}
                        </div>
                        <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                          {section}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  )
}
