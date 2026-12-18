import { useState, useEffect } from "react"
import {
  Users,
  Search,
  Filter,
  UserCheck,
  UserX,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Plus,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
  Edit3,
  Trash2,
} from "lucide-react"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { StatCard } from "./stat-card"
import { api } from "@/lib/api"

const ROLES = ["All", "Student", "Teacher", "Admin"]
const STATUS_FILTERS = ["All", "Active", "Pending", "Suspended"]

const INITIAL_USERS = [
  { id: 1, name: "Aarav Sharma", email: "aarav.sharma@student.univ.edu", role: "student", status: "active", joinedAt: "Aug 1, 2026", department: "B.Tech CSE · Sem 5", initials: "AS", color: "bg-blue-600" },
  { id: 2, name: "Priya Nair", email: "priya.nair@student.univ.edu", role: "student", status: "active", joinedAt: "Aug 1, 2026", department: "B.Tech CSE · Sem 5", initials: "PN", color: "bg-pink-600" },
  { id: 3, name: "Dr. Meera Iyer", email: "m.iyer@faculty.univ.edu", role: "teacher", status: "active", joinedAt: "Jul 15, 2026", department: "Dept. of Computer Science", initials: "MI", color: "bg-emerald-600" },
  { id: 4, name: "Prof. R. Sharma", email: "r.sharma@faculty.univ.edu", role: "teacher", status: "active", joinedAt: "Jul 20, 2026", department: "Dept. of Computer Science", initials: "RS", color: "bg-teal-600" },
  { id: 5, name: "Karan Gupta", email: "karan.g@student.univ.edu", role: "student", status: "active", joinedAt: "Aug 2, 2026", department: "B.Tech CSE · Sem 5", initials: "KG", color: "bg-orange-600" },
  { id: 6, name: "Sneha Rao", email: "sneha.rao@student.univ.edu", role: "student", status: "pending", joinedAt: "Nov 3, 2026", department: "M.Tech AI · Sem 1", initials: "SR", color: "bg-purple-600" },
  { id: 7, name: "Rahul Kumar", email: "rahul.k@student.univ.edu", role: "student", status: "suspended", joinedAt: "Aug 5, 2026", department: "B.Tech CSE · Sem 3", initials: "RK", color: "bg-red-600" },
  { id: 8, name: "Prof. A. Kumar", email: "a.kumar@faculty.univ.edu", role: "teacher", status: "pending", joinedAt: "Nov 1, 2026", department: "Dept. of Electronics", initials: "AK", color: "bg-indigo-600" },
  { id: 9, name: "Rohan Verma", email: "r.verma@admin.univ.edu", role: "admin", status: "active", joinedAt: "Jun 1, 2026", department: "Platform Administration", initials: "RV", color: "bg-slate-700" },
]

const statusColors = {
  active: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  pending: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  suspended: "bg-red-500/10 text-red-600 dark:text-red-400",
}

const roleIcons = {
  student: GraduationCap,
  teacher: BookOpen,
  admin: ShieldCheck,
}

export function AdminUserManagement() {
  const [users, setUsers] = useState(INITIAL_USERS)
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("All")
  const [statusFilter, setStatusFilter] = useState("All")
  const [showUserForm, setShowUserForm] = useState(false)
  const [editingUser, setEditingUser] = useState(null)
  const [userForm, setUserForm] = useState({ name: "", email: "", role: "student", department: "" })

  useEffect(() => {
    async function loadUsers() {
      try {
        const res = await api.admin.getUsers()
        if (res?.data && Array.isArray(res.data)) {
          setUsers(res.data)
        }
      } catch {
        // Continue with local state
      }
    }
    loadUsers()
  }, [])

  const updateStatus = async (id, newStatus) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, status: newStatus } : u)))
    try {
      await api.admin.updateUserStatus(id, newStatus)
    } catch {
      // Offline fallback already updated state
    }
  }

  const handleDeleteUser = async (id) => {
    if (!window.confirm("Delete this user account?")) return
    setUsers((prev) => prev.filter((x) => x.id !== id))
    try {
      await api.admin.deleteUser(id)
    } catch {
      // Continue
    }
  }

  const openAddUser = () => {
    setEditingUser(null)
    setUserForm({ name: "", email: "", role: "student", department: "" })
    setShowUserForm(true)
  }

  const openEditUser = (user) => {
    setEditingUser(user)
    setUserForm({ name: user.name, email: user.email, role: user.role, department: user.department || "" })
    setShowUserForm(true)
  }

  const saveUser = (event) => {
    event.preventDefault()
    if (!userForm.name.trim() || !userForm.email.trim()) return
    if (editingUser) {
      setUsers((current) => current.map((user) => user.id === editingUser.id ? {
        ...user,
        ...userForm,
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        department: userForm.department.trim(),
      } : user))
    } else {
      const initials = userForm.name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()
      setUsers((current) => [{
        id: Math.max(0, ...current.map((user) => Number(user.id) || 0)) + 1,
        ...userForm,
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        department: userForm.department.trim(),
        status: "active",
        joinedAt: "Dec 17, 2026",
        initials,
        color: "bg-primary",
      }, ...current])
    }
    setShowUserForm(false)
  }

  const exportCsv = () => {
    const columns = ["Name", "Email", "Role", "Status", "Department", "Joined"]
    const rows = filtered.map((user) => [user.name, user.email, user.role, user.status, user.department, user.joinedAt])
    const csv = [columns, ...rows].map((row) => row.map((value) => `"${String(value || "").replace(/"/g, '""')}"`).join(",")).join("\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }))
    const link = document.createElement("a")
    link.href = url
    link.download = "campushub-users.csv"
    link.click()
    URL.revokeObjectURL(url)
  }

  const filtered = users.filter((u) => {
    const matchSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
    const matchRole = roleFilter === "All" || u.role === roleFilter.toLowerCase()
    const matchStatus = statusFilter === "All" || u.status === statusFilter.toLowerCase()
    return matchSearch && matchRole && matchStatus
  })

  const stats = {
    total: users.length,
    students: users.filter((u) => u.role === "student").length,
    teachers: users.filter((u) => u.role === "teacher").length,
    pending: users.filter((u) => u.status === "pending").length,
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10">
            <Users className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
              User Management
            </h1>
            <p className="text-sm text-muted-foreground">
              {stats.total} total accounts · {stats.pending} awaiting approval
            </p>
          </div>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <Button variant="outline" className="gap-2 cursor-pointer" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button className="gap-2 cursor-pointer" onClick={openAddUser}>
            <Plus className="h-4 w-4" />
            Add User
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Total Users" value={stats.total} trend="+124 this month" />
        <StatCard icon={GraduationCap} label="Students" value={stats.students} trend="+98 this month" accent="accent" />
        <StatCard icon={BookOpen} label="Faculty" value={stats.teachers} trend="+12 this month" />
        <StatCard icon={Clock} label="Pending Approval" value={stats.pending} trend="needs review" />
      </div>

      {/* Pending Approvals Alert Banner */}
      {users.filter((u) => u.status === "pending").length > 0 && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
          <div className="flex items-start gap-3 p-4">
            <Clock className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
                {users.filter((u) => u.status === "pending").length} accounts awaiting approval
              </p>
              <div className="mt-2 space-y-2">
                {users.filter((u) => u.status === "pending").map((u) => (
                  <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/50 dark:border-amber-800/50 pb-2 last:border-0 last:pb-0">
                    <span className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                      {u.name} ({u.role}) — {u.email}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="h-7 gap-1 text-xs bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer"
                        onClick={() => updateStatus(u.id, "active")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-xs border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 cursor-pointer"
                        onClick={() => updateStatus(u.id, "suspended")}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Search + Filters */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search users by name or email…"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap gap-4">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
              <Filter className="h-3.5 w-3.5" /> Role:
            </span>
            {ROLES.map((r) => (
              <button
                key={r}
                onClick={() => setRoleFilter(r)}
                className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  roleFilter === r
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-muted-foreground hover:bg-muted"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-semibold text-muted-foreground">Status:</span>
            {STATUS_FILTERS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`rounded-2xl px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === s
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-secondary text-muted-foreground hover:bg-muted"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Users Table / List */}
      <Card>
        <div className="divide-y divide-border">
          {/* Table Header */}
          <div className="hidden sm:grid grid-cols-12 gap-4 px-6 py-3 bg-muted/30">
            <span className="col-span-4 text-xs font-semibold text-muted-foreground uppercase tracking-wide">User</span>
            <span className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Role</span>
            <span className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</span>
            <span className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide">Joined</span>
            <span className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wide text-right">Actions</span>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <Users className="h-10 w-10 text-muted-foreground/40" />
              <p className="mt-3 font-semibold text-foreground">No users found</p>
              <p className="mt-1 text-xs text-muted-foreground">Adjust your filters to see users.</p>
            </div>
          ) : (
            filtered.map((u) => {
              const RoleIcon = roleIcons[u.role] || Users
              return (
                <div key={u.id} className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 px-6 py-4 items-center hover:bg-muted/20 transition-colors">
                  {/* User */}
                  <div className="sm:col-span-4 flex items-center gap-3">
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className={`${u.color || "bg-primary"} text-xs font-bold text-white`}>
                        {u.initials || "U"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{u.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                    </div>
                  </div>

                  {/* Role */}
                  <div className="sm:col-span-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground capitalize">
                      <RoleIcon className="h-3.5 w-3.5" />
                      {u.role}
                    </span>
                    <p className="text-[11px] text-muted-foreground/70 truncate">{u.department}</p>
                  </div>

                  {/* Status */}
                  <div className="sm:col-span-2">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusColors[u.status]}`}>
                      {u.status}
                    </span>
                  </div>

                  {/* Joined */}
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground">{u.joinedAt}</p>
                  </div>

                  {/* Actions */}
                  <div className="sm:col-span-2 flex items-center gap-2 justify-start sm:justify-end">
                    {u.status === "active" && u.role !== "admin" && (
                      <button
                        onClick={() => updateStatus(u.id, "suspended")}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors cursor-pointer"
                        title="Suspend User"
                      >
                        <UserX className="h-4 w-4" />
                      </button>
                    )}
                    {u.status === "suspended" && (
                      <button
                        onClick={() => updateStatus(u.id, "active")}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/20 transition-colors cursor-pointer"
                        title="Reactivate User"
                      >
                        <UserCheck className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() => openEditUser(u)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors cursor-pointer"
                      title="Edit User"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    {u.role !== "admin" && (
                      <button
                        onClick={() => handleDeleteUser(u.id)}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors cursor-pointer"
                        title="Delete User"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </div>
      </Card>
      {showUserForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md p-6">
            <div className="mb-5">
              <h2 className="text-lg font-bold">{editingUser ? "Edit user" : "Add user"}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Update account details for this demo workspace.</p>
            </div>
            <form onSubmit={saveUser} className="space-y-4">
              <div><label className="text-xs font-semibold text-muted-foreground">Name</label><Input required className="mt-1.5" value={userForm.name} onChange={(event) => setUserForm((current) => ({ ...current, name: event.target.value }))} /></div>
              <div><label className="text-xs font-semibold text-muted-foreground">Email</label><Input required type="email" className="mt-1.5" value={userForm.email} onChange={(event) => setUserForm((current) => ({ ...current, email: event.target.value }))} /></div>
              <div><label className="text-xs font-semibold text-muted-foreground">Role</label><select className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={userForm.role} onChange={(event) => setUserForm((current) => ({ ...current, role: event.target.value }))}><option value="student">Student</option><option value="teacher">Teacher</option><option value="admin">Admin</option></select></div>
              <div><label className="text-xs font-semibold text-muted-foreground">Department</label><Input className="mt-1.5" value={userForm.department} onChange={(event) => setUserForm((current) => ({ ...current, department: event.target.value }))} /></div>
              <div className="flex gap-2 pt-2"><Button type="button" variant="outline" className="flex-1" onClick={() => setShowUserForm(false)}>Cancel</Button><Button type="submit" className="flex-1">{editingUser ? "Save changes" : "Add user"}</Button></div>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
