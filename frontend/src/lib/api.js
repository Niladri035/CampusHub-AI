import { clearStoredAuth, getStoredAuth } from "./auth-storage";
import { demoAdminUsers, demoModerationItems, demoQuizzes, demoStudentDashboard } from "./demo-data";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api").replace(/\/+$/, "");

function queryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

function parseBody(options) {
  try {
    return options.body ? JSON.parse(options.body) : {};
  } catch {
    return {};
  }
}

function demoFallback(endpoint, options = {}) {
  const body = parseBody(options);
  const method = options.method || "GET";

  if (endpoint === "/backend/features") {
    return {
      service: "CampusHub AI Backend",
      status: "demo",
      port: 5000,
      timestamp: new Date().toISOString(),
      uptime: 0,
      openAiConfigured: false,
      features: [
        { name: "Student dashboard", status: "active", endpoint: "/api/student/dashboard" },
        { name: "AI quizzes", status: "active", endpoint: "/api/student/quizzes" },
        { name: "AI doubt solver", status: "active", endpoint: "/api/doubt-solver" },
        { name: "Teachers and sessions", status: "active", endpoint: "/api/student/teachers" },
        { name: "Study groups", status: "active", endpoint: "/api/student/study-groups" },
        { name: "Knowledge base", status: "active", endpoint: "/api/student/resources" },
        { name: "Notifications", status: "active", endpoint: "/api/student/notifications" },
        { name: "Admin management", status: "active", endpoint: "/api/admin" },
      ],
    };
  }

  if (endpoint === "/student/dashboard") {
    return demoStudentDashboard;
  }

  if (endpoint === "/student/revision-plan/regenerate" && method === "POST") {
    return [
      { id: "demo-plan-1", day: "Today", task: "Dynamic Programming — 45 min", done: false },
      { id: "demo-plan-2", day: "Tomorrow", task: "DBMS Normalization — 30 min", done: false },
      { id: "demo-plan-3", day: "Wed", task: "Networks recap quiz — 20 min", done: false },
    ];
  }

  if (endpoint.startsWith("/student/revision-plan/") && method === "PATCH") {
    const id = endpoint.split("/").at(-1);
    return { id, day: "Today", task: "Dynamic Programming — 45 min", done: body.done };
  }

  if (endpoint === "/student/quizzes") {
    return demoQuizzes.map(({ items, ...quiz }) => quiz);
  }

  if (endpoint.startsWith("/student/quizzes/") && method === "GET") {
    const id = endpoint.split("/").at(-1);
    const quiz = demoQuizzes.find((item) => item.id === id);
    if (quiz?.items) return quiz;
  }

  if (endpoint === "/student/quizzes/generate" && method === "POST") {
    const id = `quiz-${Date.now()}`;
    return {
      id,
      title: `${body.topic || "Custom Topic"} — ${body.difficulty || "Medium"}`,
      subject: body.topic || "Custom Topic",
      estimatedTime: "6 min",
      difficulty: body.difficulty || "Medium",
      status: "pending",
      aiGenerated: true,
      questionCount: 3,
      items: [
        { id: `${id}-1`, prompt: `Which concept is most closely associated with ${body.topic || "this topic"}?`, options: ["Core principle", "Unrelated notation", "Random sampling", "Hardware clock"] },
        { id: `${id}-2`, prompt: "Which approach is appropriate for a practice problem?", options: ["Guess without reading", "Apply the relevant model or algorithm", "Skip validation", "Change the requirement"] },
        { id: `${id}-3`, prompt: "What should you verify after solving the problem?", options: ["Nothing", "Only the answer format", "The assumptions and result", "A different problem"] },
      ],
    };
  }

  if (endpoint.startsWith("/student/quizzes/") && endpoint.endsWith("/submit") && method === "POST") {
    const id = endpoint.split("/").at(-2);
    const quiz = demoQuizzes.find((item) => item.id === id);
    const answers = body.answers || [];
    const answerKeys = id === "q1" ? [1, 2, 0] : id === "q2" ? [1, 0, 0] : id === "q3" ? [2, 0, 1] : [];
    const correctCount = quiz?.items
      ? quiz.items.reduce((total, question, index) => total + Number(answers[index]?.selectedIndex === answerKeys[index]), 0)
      : 0;
    const score = quiz?.items?.length ? Math.round((correctCount / quiz.items.length) * 100) : 0;
    return {
      score,
      correctCount,
      total: quiz?.items?.length || 0,
      pointsAwarded: correctCount * 10,
      feedback: (quiz?.items || []).map((question, index) => ({
        questionId: question.id,
        correctIndex: answerKeys[index],
        selectedIndex: answers[index]?.selectedIndex,
        isCorrect: answers[index]?.selectedIndex === answerKeys[index],
        explanation: "Review the concept and work through each step of the problem.",
      })),
    };
  }

  if (endpoint === "/student/analytics") {
    return {
      studyStreak: 14,
      quizzesCompleted: 38,
      averageQuizScore: 78,
      totalStudyHours: 11.5,
      weeklyHours: [
        { day: "Mon", hours: 1.5 },
        { day: "Tue", hours: 2.0 },
        { day: "Wed", hours: 1.2 },
        { day: "Thu", hours: 2.4 },
        { day: "Fri", hours: 1.8 },
        { day: "Sat", hours: 1.6 },
        { day: "Sun", hours: 1.0 },
      ],
      subjectMastery: [
        { subject: "DSA", mastery: 72, change: 6 },
        { subject: "DBMS", mastery: 68, change: 3 },
        { subject: "Operating Systems", mastery: 64, change: -2 },
        { subject: "Computer Networks", mastery: 61, change: 4 },
      ],
      quizHistory: [
        { id: "a1", title: "Graph Algorithms - BFS & DFS", subject: "DSA", score: 83, date: "2026-12-16T18:30:00.000Z" },
        { id: "a2", title: "SQL Joins & Indexing", subject: "DBMS", score: 70, date: "2026-12-14T16:00:00.000Z" },
        { id: "a3", title: "Process Scheduling", subject: "Operating Systems", score: 80, date: "2026-12-12T15:00:00.000Z" },
      ],
    };
  }

  if (endpoint === "/student/achievements") {
    const achievements = [
      { id: "streak-7", title: "Week Warrior", description: "Study for 7 consecutive days.", icon: "flame", color: "orange", unlocked: true, progress: 14, target: 7 },
      { id: "quiz-10", title: "Quiz Explorer", description: "Complete 10 practice quizzes.", icon: "target", color: "blue", unlocked: true, progress: 38, target: 10 },
      { id: "group-join", title: "Team Learner", description: "Join a study group.", icon: "users", color: "mint", unlocked: true, progress: 2, target: 1 },
      { id: "perfect-score", title: "Perfect Score", description: "Score 100% in a practice quiz.", icon: "star", color: "purple", unlocked: false, progress: 83, target: 100 },
    ];
    return { achievements, summary: { points: 2480, rank: 7 } };
  }

  if (endpoint === "/student/notifications") {
    if (method === "PATCH") {
      const id = endpoint.split("/").at(-1);
      return { id, type: "quiz", title: "Quiz results are ready", message: "Open your latest quiz to review the answers.", read: body.read !== false, createdAt: "2026-12-16T18:30:00.000Z" };
    }
    return [
      { id: "n1", type: "quiz", title: "Quiz results are ready", message: "You scored 83% on Graph Algorithms - BFS & DFS.", read: false, createdAt: "2026-12-16T18:30:00.000Z" },
      { id: "n2", type: "resource", title: "New course note indexed", message: "Dynamic Programming revision notes were added to the knowledge base.", read: false, createdAt: "2026-12-16T14:10:00.000Z" },
      { id: "n3", type: "study", title: "Study group activity", message: "New messages are waiting in cse-algo-prep-2026.", read: true, createdAt: "2026-12-15T17:20:00.000Z" },
      { id: "n4", type: "session", title: "Teacher session confirmed", message: "Your DBMS doubt session is confirmed for 3:00 PM.", read: true, createdAt: "2026-12-15T10:00:00.000Z" },
    ];
  }

  if (endpoint === "/student/notifications/read-all" && method === "PATCH") {
    return [
      { id: "n1", type: "quiz", title: "Quiz results are ready", message: "You scored 83% on Graph Algorithms - BFS & DFS.", read: true, createdAt: "2026-12-16T18:30:00.000Z" },
      { id: "n2", type: "resource", title: "New course note indexed", message: "Dynamic Programming revision notes were added to the knowledge base.", read: true, createdAt: "2026-12-16T14:10:00.000Z" },
      { id: "n3", type: "study", title: "Study group activity", message: "New messages are waiting in cse-algo-prep-2026.", read: true, createdAt: "2026-12-15T17:20:00.000Z" },
      { id: "n4", type: "session", title: "Teacher session confirmed", message: "Your DBMS doubt session is confirmed for 3:00 PM.", read: true, createdAt: "2026-12-15T10:00:00.000Z" },
    ];
  }

  if (endpoint.startsWith("/student/notifications/") && method === "PATCH") {
    const id = endpoint.split("/").at(-1);
    return { id, type: "quiz", title: "Quiz results are ready", message: "Open your latest quiz to review the answers.", read: body.read !== false, createdAt: "2026-12-16T18:30:00.000Z" };
  }

  if (endpoint.startsWith("/student/notifications/") && method === "DELETE") {
    return null;
  }

  if (endpoint.startsWith("/student/teachers")) {
    if (endpoint.endsWith("/sessions")) {
      return [];
    }
    if (endpoint.endsWith("/book")) {
      const teacherNames = {
        "teacher-meera": "Dr. Meera Iyer",
        "teacher-rohan": "Prof. R. Sharma",
        "teacher-anil": "Prof. A. Kumar",
      };
      return {
        id: `session-${Date.now()}`,
        teacherId: body.teacherId,
        teacherName: teacherNames[body.teacherId] || body.teacherName || "Dr. Meera Iyer",
        topic: body.topic || "Course doubt",
        slot: body.slot || "Open slot",
        status: "pending",
      };
    }
    return [
      { id: "teacher-meera", name: "Dr. Meera Iyer", initials: "MI", department: "Computer Science", subjects: ["Algorithms", "Data Structures", "Discrete Math"], rating: 4.9, reviews: 128, studentsHelped: 214, sessions: 47, bio: "Makes challenging algorithm concepts practical through worked examples.", availableSlots: ["Today - 4:00 PM", "Tomorrow - 11:00 AM"], isAvailable: true },
      { id: "teacher-rohan", name: "Prof. R. Sharma", initials: "RS", department: "Computer Science", subjects: ["DBMS", "SQL", "Data Warehousing"], rating: 4.7, reviews: 93, studentsHelped: 178, sessions: 35, bio: "Database systems faculty with a focus on query design and normalization.", availableSlots: ["Tomorrow - 10:00 AM", "Thu - 2:00 PM"], isAvailable: true },
      { id: "teacher-anil", name: "Prof. A. Kumar", initials: "AK", department: "Computer Science", subjects: ["Computer Networks", "Network Security", "OSI Model"], rating: 4.6, reviews: 72, studentsHelped: 145, sessions: 29, bio: "Helps students connect networking theory to real protocol behavior.", availableSlots: ["Wed - 2:00 PM", "Fri - 12:00 PM"], isAvailable: true },
    ];
  }

  if (endpoint === "/student/study-groups") {
    if (method === "POST") {
      return { id: `group-${Date.now()}`, name: body.name, subject: body.subject || "DSA", description: body.description || "", members: 1, online: 1, isJoined: true, isPrivate: false, hot: false, tags: [body.subject || "DSA"], messages: [] };
    }
    return [
      { id: "group-dsa", name: "cse-algo-prep-2026", subject: "DSA", description: "Algorithm interview prep and competitive programming.", members: 18, online: 4, isJoined: true, isPrivate: false, hot: true, tags: ["Algorithms", "Competitive Programming"], messageCount: 2 },
      { id: "group-dbms", name: "dbms-revision-sem5", subject: "DBMS", description: "Normalization and SQL query practice.", members: 12, online: 2, isJoined: true, isPrivate: false, hot: false, tags: ["SQL", "Normalization"], messageCount: 1 },
      { id: "group-os", name: "os-deadlock-study", subject: "Operating Systems", description: "Deadlocks, scheduling, and process synchronization.", members: 9, online: 1, isJoined: false, isPrivate: false, hot: false, tags: ["Deadlocks", "Scheduling"], messageCount: 0 },
    ];
  }

  if (endpoint.startsWith("/student/study-groups/") && endpoint.endsWith("/membership")) {
    const id = endpoint.split("/")[3];
    return { id, name: id === "group-dsa" ? "cse-algo-prep-2026" : "study-group", subject: "DSA", description: "", members: 12, online: 2, isJoined: body.joined, isPrivate: false, hot: false, tags: [], messages: [] };
  }

  if (endpoint.startsWith("/student/study-groups/") && endpoint.endsWith("/messages")) {
    if (method === "POST") {
      return { id: `message-${Date.now()}`, name: "Aarav Sharma", text: body.text || "", createdAt: new Date().toISOString() };
    }
    return [
      { id: "m1", name: "Meera", text: "Today: dynamic programming patterns at 5 PM.", createdAt: "2026-12-16T17:00:00.000Z" },
      { id: "m2", name: "Aarav Sharma", text: "I will bring the coin-change examples.", createdAt: "2026-12-16T17:10:00.000Z" },
    ];
  }

  if (endpoint.startsWith("/student/resources")) {
    if (method === "PATCH") {
      const id = endpoint.split("/")[3];
      return { id, title: "Course note", subject: "DSA", starred: body.starred, indexed: true, pages: 3, downloads: 4 };
    }
    if (method === "POST") {
      return { id: `resource-${Date.now()}`, title: body.title || "Uploaded note", subject: body.subject || "DSA", starred: false, indexed: true, pages: Math.max(1, Math.ceil((body.content || "").length / 500)), downloads: 0 };
    }
    if (endpoint.includes("/download")) {
      const id = endpoint.split("/")[3];
      return { id, title: "Course note", content: "CampusHub demo course note.\n\nThis text is available locally while the demo is running.", downloads: 25 };
    }
    return [
      { id: "r1", title: "Dynamic Programming Patterns", subject: "DSA", starred: true, indexed: true, pages: 8, downloads: 24, createdAt: "2026-12-14T10:00:00.000Z" },
      { id: "r2", title: "DBMS Normalization Notes", subject: "DBMS", starred: false, indexed: true, pages: 6, downloads: 18, createdAt: "2026-12-13T09:30:00.000Z" },
      { id: "r3", title: "TCP Congestion Control", subject: "Computer Networks", starred: false, indexed: true, pages: 5, downloads: 11, createdAt: "2026-12-12T12:00:00.000Z" },
    ];
  }

  if (endpoint === "/doubt-solver") {
    return {
      answer: `## Demo Offline Fallback\nThe backend API at \`${API_BASE}\` could not be reached right now.\n\n- Wait a few seconds if the server is waking up, or check your connection to enable PDF upload, Pinecone RAG, and live web search.`,
      sources: [{ title: "CampusHub Course Notes", subject: "Demo", page: 1, snippet: "Start the backend server to search your uploaded PDFs and course notes." }],
      webSources: [],
      followUps: [],
      agentTrace: [],
      confidence: 50,
      vectorBackend: "local-vector",
      mode: "demo-fallback",
    };
  }

  if (endpoint === "/admin/overview") {
    return {
      stats: {
        totalUsers: 3842,
        notesIndexed: "12.4k",
        pendingModeration: demoModerationItems.length,
        uptime: "99.9%",
      },
      moderationQueue: demoModerationItems.map((item) => ({
        id: item.id,
        title: item.title,
        by: item.by,
        reason: item.reason,
        severity: item.severity,
      })),
    };
  }
  if (endpoint === "/admin/users") {
    if (method === "PATCH") {
      const id = Number(endpoint.split("/")[3]);
      return demoAdminUsers.find((user) => user.id === id) || { id, status: body.status };
    }
    if (method === "DELETE") return null;
    return demoAdminUsers;
  }
  if (endpoint.startsWith("/admin/users/")) {
    const id = Number(endpoint.split("/")[3]);
    const user = demoAdminUsers.find((item) => item.id === id);
    if (method === "PATCH") return user ? { ...user, status: body.status } : { id, status: body.status };
    if (method === "DELETE") return null;
  }
  if (endpoint === "/admin/moderation") return demoModerationItems;
  if (endpoint.startsWith("/admin/moderation/") && method === "POST") {
    return { success: true, action: body.action || "approve" };
  }
  if (endpoint === "/admin/reports") {
    return {
      summary: { totalUsers: 3842, documents: 12480, aiQueries: 1204, uptime: "99.9%" },
      reports: [],
    };
  }
  if (endpoint === "/admin/audit-logs") {
    return [
      { id: 1, actor: "Rohan Verma", actorType: "admin", action: "Approved teacher application", resource: "Prof. A. Kumar", category: "Authentication", time: "1 hr ago", ip: "10.0.0.1", severity: "info" },
      { id: 2, actor: "System", actorType: "system", action: "Nightly backup completed", resource: "All databases", category: "System", time: "3 hrs ago", ip: "—", severity: "success" },
    ];
  }

  return null;
}

async function request(endpoint, options = {}) {
  const { skipAuth = false, isFormData = false, ...fetchOptions } = options;
  const token = !skipAuth ? getStoredAuth()?.token : null;
  let res;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, {
      ...fetchOptions,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...fetchOptions.headers,
      },
    });
  } catch (error) {
    if (error instanceof TypeError) {
      if (endpoint === "/auth/logout") {
        return { success: true, message: "Logged out locally." };
      }
      if (endpoint.startsWith("/auth/") || endpoint === "/doubt-solver/upload-pdf") {
        const offlineError = new Error(`Unable to reach the backend server at ${API_BASE}. If deployed on Render free tier, wait 20-30s for it to wake up and try again.`);
        offlineError.status = 503;
        throw offlineError;
      }
      const data = demoFallback(endpoint, options);
      const points = endpoint.startsWith("/student/revision-plan/") && (options.method || "GET") === "PATCH"
        ? { points: 2480 }
        : {};
      return { success: true, data, demoFallback: true, ...points };
    }
    throw error;
  }
  const payload = await res.json();
  if (!res.ok) {
    if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
      clearStoredAuth();
      window.dispatchEvent(new CustomEvent("campushub:unauthorized"));
    }
    const error = new Error(payload.message || `Request failed with status ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return payload;
}

export const api = {
  auth: {
    getConfig: () => request("/auth/config", { skipAuth: true }),
    login: (credentials) =>
      request("/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials),
        skipAuth: true,
      }),
    register: (userData) =>
      request("/auth/register", {
        method: "POST",
        body: JSON.stringify(userData),
        skipAuth: true,
      }),
    googleLogin: (credential, rememberMe = true) =>
      request("/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential, rememberMe }),
        skipAuth: true,
      }),
    logout: () =>
      request("/auth/logout", {
        method: "POST",
      }),
    me: () => request("/auth/me"),
    updateProfile: (updates) =>
      request("/auth/me", {
        method: "PATCH",
        body: JSON.stringify(updates),
      }),
    changePassword: (payload) =>
      request("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
  },
  backend: {
    getFeatures: () => request("/backend/features"),
  },
  // Student API
  student: {
    getDashboard: () => request("/student/dashboard"),
    regeneratePlan: () => request("/student/revision-plan/regenerate", { method: "POST" }),
    updateRevisionTask: (id, done) =>
      request(`/student/revision-plan/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ done }),
      }),
    getQuizzes: () => request("/student/quizzes"),
    getQuiz: (id) => request(`/student/quizzes/${encodeURIComponent(id)}`),
    generateQuiz: (quizData) =>
      request("/student/quizzes/generate", {
        method: "POST",
        body: JSON.stringify(quizData),
      }),
    submitQuiz: (id, answers) =>
      request(`/student/quizzes/${encodeURIComponent(id)}/submit`, {
        method: "POST",
        body: JSON.stringify({ answers }),
      }),
    getTeachers: (filters) => request(`/student/teachers${queryString(filters)}`),
    getTeacherSessions: () => request("/student/teachers/sessions"),
    bookTeacherSession: (bookingData) =>
      request("/student/teachers/book", {
        method: "POST",
        body: JSON.stringify(bookingData),
      }),
    getStudyGroups: () => request("/student/study-groups"),
    createStudyGroup: (groupData) =>
      request("/student/study-groups", {
        method: "POST",
        body: JSON.stringify(groupData),
      }),
    updateGroupMembership: (id, joined) =>
      request(`/student/study-groups/${encodeURIComponent(id)}/membership`, {
        method: "PATCH",
        body: JSON.stringify({ joined }),
      }),
    getGroupMessages: (id) =>
      request(`/student/study-groups/${encodeURIComponent(id)}/messages`),
    sendGroupMessage: (id, text) =>
      request(`/student/study-groups/${encodeURIComponent(id)}/messages`, {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    getAnalytics: () => request("/student/analytics"),
    getResources: (filters) => request(`/student/resources${queryString(filters)}`),
    uploadResource: (resourceData) =>
      request("/student/resources", {
        method: "POST",
        body: JSON.stringify(resourceData),
      }),
    setResourceStarred: (id, starred) =>
      request(`/student/resources/${encodeURIComponent(id)}/star`, {
        method: "PATCH",
        body: JSON.stringify({ starred }),
      }),
    downloadResource: (id) =>
      request(`/student/resources/${encodeURIComponent(id)}/download`),
    fetchResourcePdfBlob: async (id, download = false) => {
      const token = getStoredAuth()?.token;
      const res = await fetch(
        `${API_BASE}/student/resources/${encodeURIComponent(id)}/file${download ? "?download=true" : ""}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        throw new Error(errPayload.message || `Could not load PDF file (${res.status})`);
      }
      return res.blob();
    },
    getAchievements: () => request("/student/achievements"),
    getNotifications: () => request("/student/notifications"),
    updateNotification: (id, read) =>
      request(`/student/notifications/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ read }),
      }),
    markAllNotificationsRead: () =>
      request("/student/notifications/read-all", { method: "PATCH" }),
    deleteNotification: (id) =>
      request(`/student/notifications/${encodeURIComponent(id)}`, { method: "DELETE" }),
  },

  doubtSolver: {
    ask: (question, options = {}) =>
      request("/doubt-solver", {
        method: "POST",
        body: JSON.stringify({
          question,
          ...(options.resourceId ? { resourceId: options.resourceId } : {}),
          ...(Array.isArray(options.messages) ? { messages: options.messages } : {}),
          includeWeb: options.includeWeb !== false,
        }),
      }),
    uploadPdf: (file, subject = "Uploaded PDF", title = "") => {
      const formData = new FormData();
      formData.append("file", file);
      if (subject) formData.append("subject", subject);
      if (title) formData.append("title", title);
      return request("/doubt-solver/upload-pdf", {
        method: "POST",
        body: formData,
        isFormData: true,
      });
    },
  },

  liveSessions: {
    list: () => request("/live-sessions"),
    create: (payload) =>
      request("/live-sessions", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    get: (id) => request(`/live-sessions/${encodeURIComponent(id)}`),
    end: (id) =>
      request(`/live-sessions/${encodeURIComponent(id)}/end`, {
        method: "POST",
      }),
    remove: (id) =>
      request(`/live-sessions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    addTranscript: (id, text) =>
      request(`/live-sessions/${encodeURIComponent(id)}/transcript`, {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    transcribeAudio: (id, audioBlob) => {
      const formData = new FormData();
      formData.append("audio", audioBlob, "speech.webm");
      return request(`/live-sessions/${encodeURIComponent(id)}/transcribe-audio`, {
        method: "POST",
        body: formData,
        isFormData: true,
      });
    },
    sendChat: (id, text) =>
      request(`/live-sessions/${encodeURIComponent(id)}/chat`, {
        method: "POST",
        body: JSON.stringify({ text }),
      }),
    askAi: (id, payload) =>
      request(`/live-sessions/${encodeURIComponent(id)}/ai-doubt`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    uploadRecording: (id, blob, { retentionDays = 3, durationSec = 0 } = {}) => {
      const formData = new FormData();
      const ext = blob.type?.includes("mp4") ? "mp4" : "webm";
      formData.append("video", blob, `${id}.${ext}`);
      formData.append("retentionDays", String(retentionDays));
      formData.append("durationSec", String(durationSec));
      return request(`/live-sessions/${encodeURIComponent(id)}/recording`, {
        method: "POST",
        body: formData,
        isFormData: true,
      });
    },
    getPlaybackUrl: (id) => request(`/live-sessions/${encodeURIComponent(id)}/recording/url`),
    fetchRecordingBlob: async (id) => {
      const token = getStoredAuth()?.token;
      const res = await fetch(`${API_BASE}/live-sessions/${encodeURIComponent(id)}/recording/stream`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) {
        throw new Error(`Could not load recording (${res.status})`);
      }
      return res.blob();
    },
  },

  // Teacher API
  teacher: {
    getSessionRequests: () => request("/teacher/session-requests"),
    updateSessionRequestStatus: (id, status) =>
      request(`/teacher/session-requests/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    startLiveFromRequest: (id) =>
      request(`/teacher/session-requests/${encodeURIComponent(id)}/start-live`, {
        method: "POST",
      }),
  },

  // Admin API
  admin: {
    getOverview: () => request("/admin/overview"),
    getUsers: () => request("/admin/users"),
    updateUserStatus: (id, status) =>
      request(`/admin/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    deleteUser: (id) =>
      request(`/admin/users/${id}`, {
        method: "DELETE",
      }),
    getModeration: () => request("/admin/moderation"),
    resolveModeration: (id, action) =>
      request(`/admin/moderation/${id}/resolve`, {
        method: "POST",
        body: JSON.stringify({ action }),
      }),
    getReports: () => request("/admin/reports"),
    getAuditLogs: () => request("/admin/audit-logs"),
  },
};

