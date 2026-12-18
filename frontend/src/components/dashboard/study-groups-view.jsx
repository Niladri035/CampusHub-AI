import { useCallback, useEffect, useMemo, useState } from "react"
import {
  ArrowLeft,
  CheckCircle2,
  Globe,
  Hash,
  Lock,
  MessageSquare,
  MessagesSquare,
  Plus,
  Search,
  Send,
  Users,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { api } from "@/lib/api"

const CATEGORIES = ["All", "DSA", "DBMS", "Operating Systems", "Computer Networks", "Projects"]

function GroupChatView({ group, onBack, onGroupChanged }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")

  const loadMessages = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getGroupMessages(group.id)
      setMessages(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load group messages.")
    } finally {
      setLoading(false)
    }
  }, [group.id])

  useEffect(() => {
    loadMessages()
  }, [loadMessages])

  const sendMessage = async (event) => {
    event.preventDefault()
    if (!input.trim() || sending) return
    setSending(true)
    setError("")
    try {
      const response = await api.student.sendGroupMessage(group.id, input.trim())
      setMessages((current) => [...current, response.data])
      setInput("")
      onGroupChanged?.()
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Could not send this message.")
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-11rem)] max-w-4xl flex-col">
      <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
        <Button size="icon" variant="ghost" aria-label="Back to groups" onClick={onBack}><ArrowLeft className="size-4" /></Button>
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><Hash className="size-5" /></span>
        <div className="min-w-0 flex-1"><h1 className="truncate font-bold">#{group.name}</h1><p className="text-xs text-muted-foreground">{group.members} members · {group.subject}</p></div>
        <Badge variant="secondary">{group.subject}</Badge>
      </div>
      <div className="flex-1 space-y-4 overflow-y-auto rounded-2xl border border-border bg-card p-4">
        {loading ? <div className="skeleton-shimmer h-16 rounded-xl" role="status" aria-label="Loading messages" /> : messages.length ? messages.map((message) => {
          const isMe = message.name === "Aarav Sharma"
          return (
            <div key={message.id} className={`flex gap-3 ${isMe ? "flex-row-reverse" : ""}`}>
              <Avatar className="size-8 shrink-0"><AvatarFallback className={isMe ? "bg-primary text-primary-foreground text-xs" : "bg-accent/20 text-xs"}>{message.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</AvatarFallback></Avatar>
              <div className={`flex max-w-[80%] flex-col gap-1 ${isMe ? "items-end" : ""}`}>
                {!isMe && <span className="text-xs font-semibold text-muted-foreground">{message.name}</span>}
                <p className={`rounded-2xl px-4 py-2.5 text-sm ${isMe ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary"}`}>{message.text}</p>
                <span className="text-[10px] text-muted-foreground">{new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
              </div>
            </div>
          )
        }) : !error && <p className="py-12 text-center text-sm text-muted-foreground">Start the conversation with a question or study tip.</p>}
      </div>
      {error && <div role="alert" className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadMessages}>Retry</Button></div>}
      <form onSubmit={sendMessage} className="mt-3 flex gap-2 rounded-xl border border-border bg-card p-2">
        <Input aria-label="Message" maxLength={500} value={input} onChange={(event) => setInput(event.target.value)} placeholder={`Message #${group.name}`} />
        <Button type="submit" disabled={!input.trim() || sending} aria-label="Send message"><Send className="size-4" /></Button>
      </form>
    </div>
  )
}

export function StudyGroupsView() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [activeCategory, setActiveCategory] = useState("All")
  const [joinedOnly, setJoinedOnly] = useState(false)
  const [openGroup, setOpenGroup] = useState(null)
  const [showCreate, setShowCreate] = useState(false)
  const [newGroup, setNewGroup] = useState({ name: "", subject: "DSA", description: "" })
  const [creating, setCreating] = useState(false)

  const loadGroups = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await api.student.getStudyGroups()
      setGroups(response.data)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load study groups.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadGroups()
  }, [loadGroups])

  const joinedGroups = groups.filter((group) => group.isJoined)
  const filtered = useMemo(() => groups.filter((group) => {
    const text = `${group.name} ${group.description} ${group.subject}`.toLowerCase()
    return text.includes(search.toLowerCase()) &&
      (activeCategory === "All" || group.subject === activeCategory) &&
      (!joinedOnly || group.isJoined)
  }), [groups, search, activeCategory, joinedOnly])

  const toggleJoin = async (group) => {
    setError("")
    try {
      const response = await api.student.updateGroupMembership(group.id, !group.isJoined)
      setGroups((current) => current.map((item) => item.id === group.id ? response.data : item))
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not update group membership.")
    }
  }

  const createGroup = async (event) => {
    event.preventDefault()
    setCreating(true)
    setError("")
    try {
      const response = await api.student.createStudyGroup(newGroup)
      setGroups((current) => [response.data, ...current])
      setNewGroup({ name: "", subject: "DSA", description: "" })
      setShowCreate(false)
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create the group.")
    } finally {
      setCreating(false)
    }
  }

  if (openGroup) return <GroupChatView group={openGroup} onBack={() => setOpenGroup(null)} onGroupChanged={loadGroups} />

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-primary/10 via-card to-accent/15 p-5 sm:flex-row sm:items-center md:p-7">
        <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-2xl bg-accent/20 text-accent-foreground"><MessagesSquare className="size-5" /></span><div><h1 className="font-display text-2xl font-bold">Study groups</h1><p className="text-sm text-muted-foreground">{joinedGroups.length} joined · {groups.length} peer learning spaces</p></div></div>
        <Button className="gap-2 self-start sm:self-auto" onClick={() => setShowCreate(true)}><Plus className="size-4" /> Create group</Button>
      </div>

      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"><span>{error}</span><Button size="sm" variant="outline" onClick={loadGroups}>Retry</Button></div>}

      {!!joinedGroups.length && <div className="flex flex-wrap gap-2">{joinedGroups.map((group) => <Button key={group.id} size="sm" variant="outline" onClick={() => setOpenGroup(group)}><Hash className="mr-1 size-3.5" />{group.name}</Button>)}</div>}

      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search groups by name, subject, or topic" className="pl-9" /></div>
          <Button variant={joinedOnly ? "default" : "outline"} onClick={() => setJoinedOnly((value) => !value)}><CheckCircle2 className="mr-2 size-4" /> Joined only</Button>
        </div>
        <div className="flex flex-wrap gap-2">{CATEGORIES.map((category) => <button key={category} onClick={() => setActiveCategory(category)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${activeCategory === category ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{category}</button>)}</div>
      </div>

      {loading ? <div className="space-y-3" role="status" aria-label="Loading study groups">{[1, 2, 3].map((item) => <div key={item} className="skeleton-shimmer h-32 rounded-2xl" />)}</div> : (
        <div className="space-y-3">
          {filtered.map((group) => (
            <Card key={group.id} className="interactive-card">
              <div className="flex flex-wrap items-start gap-4 p-5">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Hash className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold">#{group.name}</h2><Badge variant="secondary">{group.subject}</Badge><span className="text-xs text-muted-foreground">{group.isPrivate ? <><Lock className="mr-1 inline size-3" />Private</> : <><Globe className="mr-1 inline size-3" />Public</>}</span>{group.isJoined && <Badge className="border-0 bg-accent/20 text-accent-foreground">Joined</Badge>}</div>
                  <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">{(group.tags || []).map((tag) => <span key={tag} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-muted-foreground">{tag}</span>)}</div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
                    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Users className="size-3.5" />{group.members} members</span><span className="flex items-center gap-1"><MessageSquare className="size-3.5" />{group.messageCount} messages</span></div>
                    <div className="flex items-center gap-2">
                      {group.isJoined ? <><Button size="sm" onClick={() => setOpenGroup(group)}><MessageSquare className="mr-1.5 size-3.5" />Open chat</Button><Button size="sm" variant="ghost" onClick={() => toggleJoin(group)}>Leave</Button></> :
                        group.isPrivate ? <Button size="sm" variant="outline" disabled><Lock className="mr-1.5 size-3.5" />Invitation required</Button> :
                          <Button size="sm" onClick={() => toggleJoin(group)}><Users className="mr-1.5 size-3.5" />Join group</Button>}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
          {!filtered.length && <Card className="p-10 text-center"><MessagesSquare className="mx-auto size-9 text-muted-foreground/50" /><p className="mt-3 font-semibold">No groups found</p><p className="mt-1 text-sm text-muted-foreground">Try a different search or create a group.</p></Card>}
        </div>
      )}

      {showCreate && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><Card className="w-full max-w-lg p-6"><form onSubmit={createGroup} className="space-y-4"><div><h2 className="text-lg font-bold">Create a study group</h2><p className="text-sm text-muted-foreground">Bring classmates together around a topic.</p></div><Input required maxLength={60} placeholder="Group name" value={newGroup.name} onChange={(event) => setNewGroup((current) => ({ ...current, name: event.target.value }))} /><select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={newGroup.subject} onChange={(event) => setNewGroup((current) => ({ ...current, subject: event.target.value }))}>{CATEGORIES.filter((category) => category !== "All").map((subject) => <option key={subject}>{subject}</option>)}</select><textarea required maxLength={240} className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" placeholder="What will your group study?" value={newGroup.description} onChange={(event) => setNewGroup((current) => ({ ...current, description: event.target.value }))} /><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button><Button disabled={creating}>{creating ? "Creating…" : "Create group"}</Button></div></form></Card></div>}
    </div>
  )
}
