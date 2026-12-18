export const demoStudentDashboard = {
  profile: {
    id: "STU-2026-0842",
    name: "Aarav Sharma",
    detail: "B.Tech CSE · Semester 5",
  },
  stats: {
    streak: "14 days",
    quizzesTaken: 38,
    avgConfidence: "87%",
    points: 2480,
    rank: "#7",
  },
  weakTopics: [
    { topic: "Dynamic Programming", subject: "DSA", mastery: 42 },
    { topic: "Normalization (3NF/BCNF)", subject: "DBMS", mastery: 55 },
    { topic: "TCP Congestion Control", subject: "Computer Networks", mastery: 61 },
  ],
  revisionPlan: [
    { id: "demo-1", day: "Today", task: "Dynamic Programming — 45 min", done: true },
    { id: "demo-2", day: "Tomorrow", task: "DBMS Normalization — 30 min", done: false },
    { id: "demo-3", day: "Wed", task: "Networks recap quiz — 20 min", done: false },
  ],
  recentActivity: [
    { id: "activity-1", label: "Scored 83% on Graph Algorithms", createdAt: "2026-12-16T18:30:00.000Z" },
    { id: "activity-2", label: "Completed Dynamic Programming revision", createdAt: "2026-12-15T17:15:00.000Z" },
  ],
  recommendations: [
    { topic: "Dynamic Programming", subject: "DSA", mastery: 42 },
  ],
}

export const demoQuizzes = [
  {
    id: "q1",
    title: "Dynamic Programming — Medium",
    subject: "DSA",
    estimatedTime: "8 min",
    difficulty: "Medium",
    status: "pending",
    aiGenerated: false,
    questionCount: 3,
    items: [
      {
        id: "q1-1",
        prompt: "Which property allows dynamic programming to reuse solutions to smaller cases?",
        options: ["Randomized partitioning", "Overlapping subproblems", "Greedy choice only", "Independent inputs"],
      },
      {
        id: "q1-2",
        prompt: "What is the time complexity of memoized Fibonacci?",
        options: ["O(2^n)", "O(n log n)", "O(n)", "O(1)"],
      },
      {
        id: "q1-3",
        prompt: "Which approach fills a DP table from smaller states toward larger states?",
        options: ["Tabulation", "Backtracking", "Random sampling", "Branch prediction"],
      },
    ],
  },
  {
    id: "q2",
    title: "DBMS Normalization (3NF/BCNF)",
    subject: "DBMS",
    estimatedTime: "8 min",
    difficulty: "Hard",
    status: "pending",
    aiGenerated: false,
    questionCount: 3,
    items: [
      {
        id: "q2-1",
        prompt: "A relation is in 3NF when it is in 2NF and has no transitive dependency of a non-key attribute on a:",
        options: ["Foreign key", "Candidate key", "View", "Index"],
      },
      {
        id: "q2-2",
        prompt: "Which anomaly can normalization help reduce?",
        options: ["Insertion anomaly", "Clock drift", "Packet collision", "Deadlock starvation"],
      },
      {
        id: "q2-3",
        prompt: "What is the main purpose of a database index?",
        options: ["Speed up lookups", "Guarantee atomicity", "Compress every row", "Replace primary keys"],
      },
    ],
  },
  {
    id: "q3",
    title: "Operating Systems — Deadlocks",
    subject: "Operating Systems",
    estimatedTime: "8 min",
    difficulty: "Medium",
    status: "pending",
    aiGenerated: false,
    questionCount: 3,
    items: [
      {
        id: "q3-1",
        prompt: "How many necessary Coffman conditions must hold simultaneously for deadlock?",
        options: ["Two", "Three", "Four", "Five"],
      },
      {
        id: "q3-2",
        prompt: "Which strategy can prevent circular wait?",
        options: ["Impose a total order on resource acquisition", "Increase the time quantum", "Disable all interrupts", "Use a larger cache"],
      },
      {
        id: "q3-3",
        prompt: "A process holds one resource while waiting for another. This is:",
        options: ["Mutual exclusion", "Hold and wait", "No preemption", "Circular buffering"],
      },
    ],
  },
  {
    id: "q4",
    title: "Graph Algorithms — BFS & DFS",
    subject: "DSA",
    estimatedTime: "8 min",
    difficulty: "Easy",
    status: "completed",
    score: 83,
    attempts: 1,
    aiGenerated: false,
    questionCount: 3,
  },
  {
    id: "q5",
    title: "SQL Joins & Indexing",
    subject: "DBMS",
    estimatedTime: "8 min",
    difficulty: "Medium",
    status: "completed",
    score: 70,
    attempts: 1,
    aiGenerated: false,
    questionCount: 3,
  },
]

export const demoQuizAnswers = {
  q1: [1, 2, 0],
  q2: [1, 0, 0],
  q3: [2, 0, 1],
}

export const demoQuizExplanations = {
  q1: [
    "Overlapping subproblems means the same smaller cases recur, so memoization or tabulation can reuse their results.",
    "Each Fibonacci value is computed once, giving O(n) time.",
    "Tabulation iteratively fills a table in an order where each state can use previously computed states.",
  ],
  q2: [
    "3NF removes transitive dependencies of non-key attributes on candidate keys.",
    "Normalization helps reduce insertion, update, and deletion anomalies.",
    "Indexes improve lookup performance, with additional storage and write-maintenance costs.",
  ],
  q3: [
    "The four Coffman conditions must hold simultaneously for deadlock.",
    "A consistent resource ordering prevents processes from forming a circular chain of waits.",
    "Hold and wait means a process retains resources while requesting additional ones.",
  ],
}

export const demoAdminUsers = [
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

export const demoModerationItems = [
  { id: 1, title: "Unit-3 Notes.pdf", type: "document", by: "user_2481", reportedBy: "Dr. Meera Iyer", reason: "Possible copyright infringement", details: "Contains copyrighted textbook excerpts without attribution.", severity: "high", reportedAt: "15 min ago", status: "pending" },
  { id: 2, title: "Comment on 'DP Patterns'", type: "comment", by: "user_9932", reportedBy: "Priya Nair", reason: "Spam link detected", details: "Comment contains external phishing link disguised as study material.", severity: "high", reportedAt: "32 min ago", status: "pending" },
  { id: 3, title: "OS Cheatsheet.docx", type: "document", by: "user_1120", reportedBy: "AI Content Filter", reason: "Auto-flagged: low quality content", details: "Document appears to be AI-generated without factual verification.", severity: "medium", reportedAt: "2 hours ago", status: "pending" },
  { id: 4, title: "Study Group: exam-answers-leaked", type: "study_group", by: "user_4421", reportedBy: "Multiple users (3)", reason: "Sharing unauthorized exam content", details: "Group description explicitly mentions sharing leaked question papers.", severity: "high", reportedAt: "3 hours ago", status: "pending" },
  { id: 5, title: "Profile: fake_professor_01", type: "profile", by: "user_8821", reportedBy: "Prof. R. Sharma", reason: "Impersonating faculty", details: "Profile is impersonating a faculty member with a fake academic title.", severity: "medium", reportedAt: "5 hours ago", status: "pending" },
  { id: 6, title: "DBMS Notes — Old Edition", type: "document", by: "user_3344", reportedBy: "AI Content Filter", reason: "Duplicate content detected", details: "95% similarity with an already indexed document in the knowledge base.", severity: "low", reportedAt: "Yesterday", status: "pending" },
]
