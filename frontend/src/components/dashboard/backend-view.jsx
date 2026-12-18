import { useCallback, useEffect, useState } from "react"
import { Activity, Bot, CheckCircle2, RefreshCw, ServerCog } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"

export function BackendView() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const loadStatus = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.backend.getFeatures()
      setData(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load backend status.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-primary/10 text-primary"><ServerCog className="size-5" /></span>
          <div><h1 className="font-display text-2xl font-bold">Backend services</h1><p className="text-sm text-muted-foreground">Monitor API services and available platform features.</p></div>
        </div>
        <Button variant="outline" className="gap-2 self-start sm:self-auto" onClick={loadStatus} disabled={loading}><RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} /> Refresh</Button>
      </div>

      {error && <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2"><div className="skeleton-shimmer h-32 rounded-2xl" /><div className="skeleton-shimmer h-32 rounded-2xl" /></div>
      ) : data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600"><CheckCircle2 className="size-5" /></span><div><p className="text-xs text-muted-foreground">API status</p><p className="text-lg font-bold capitalize">{data.status}</p></div></div></Card>
            <Card className="p-5"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Activity className="size-5" /></span><div><p className="text-xs text-muted-foreground">Port</p><p className="text-lg font-bold">{data.port}</p></div></div></Card>
            <Card className="p-5"><div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600"><Bot className="size-5" /></span><div><p className="text-xs text-muted-foreground">OpenAI integration</p><p className="text-lg font-bold">{data.openAiConfigured ? "Configured" : "Not configured"}</p></div></div></Card>
          </div>

          <Card>
            <div className="flex items-center justify-between px-6"><h2 className="font-display text-lg font-semibold">Available features</h2><Badge variant="secondary">{data.features.length} active</Badge></div>
            <div className="divide-y divide-border">
              {data.features.map((feature) => (
                <div key={feature.name} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                  <div><p className="text-sm font-semibold">{feature.name}</p><p className="mt-1 font-mono text-xs text-muted-foreground">{feature.endpoint}</p></div>
                  <Badge className="border-0 bg-emerald-500/10 text-emerald-600">{feature.status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  )
}
