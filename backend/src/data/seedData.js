import crypto from 'node:crypto';

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const derivedKey = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash: derivedKey };
}

export function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function buildSeedUser(user, defaultPassword) {
  const { salt, hash } = hashPassword(defaultPassword);
  return {
    ...user,
    googleId: null,
    avatarUrl: null,
    passwordSalt: salt,
    passwordHash: hash,
  };
}

export function createSeedUsers() {
  return [
    buildSeedUser(
      {
        id: '1',
        userCode: 'STU-2026-0842',
        name: 'Aarav Sharma',
        email: 'aarav.sharma@student.univ.edu',
        role: 'student',
        status: 'active',
        joinedAt: 'Aug 1, 2026',
        department: 'B.Tech CSE · Sem 5',
        initials: 'AS',
        color: 'bg-blue-600',
        streakDays: 14,
        quizzesTaken: 38,
        avgConfidence: 87,
        points: 2480,
        globalRank: 7,
      },
      'Student@123',
    ),
    buildSeedUser(
      {
        id: '2',
        userCode: 'STU-2026-0843',
        name: 'Priya Nair',
        email: 'priya.nair@student.univ.edu',
        role: 'student',
        status: 'active',
        joinedAt: 'Aug 1, 2026',
        department: 'B.Tech CSE · Sem 5',
        initials: 'PN',
        color: 'bg-pink-600',
        streakDays: 9,
        quizzesTaken: 21,
        avgConfidence: 79,
        points: 1640,
        globalRank: 14,
      },
      'Student@123',
    ),
    buildSeedUser(
      {
        id: '3',
        userCode: 'FAC-2026-0112',
        name: 'Dr. Meera Iyer',
        email: 'm.iyer@faculty.univ.edu',
        role: 'teacher',
        status: 'active',
        joinedAt: 'Jul 15, 2026',
        department: 'Dept. of Computer Science',
        initials: 'MI',
        color: 'bg-emerald-600',
        streakDays: 0,
        quizzesTaken: 0,
        avgConfidence: 0,
        points: 0,
        globalRank: 1,
      },
      'Teacher@123',
    ),
    buildSeedUser(
      {
        id: '4',
        userCode: 'FAC-2026-0115',
        name: 'Prof. R. Sharma',
        email: 'r.sharma@faculty.univ.edu',
        role: 'teacher',
        status: 'active',
        joinedAt: 'Jul 20, 2026',
        department: 'Dept. of Computer Science',
        initials: 'RS',
        color: 'bg-teal-600',
        streakDays: 0,
        quizzesTaken: 0,
        avgConfidence: 0,
        points: 0,
        globalRank: 1,
      },
      'Teacher@123',
    ),
    buildSeedUser(
      {
        id: '5',
        userCode: 'STU-2026-0850',
        name: 'Karan Gupta',
        email: 'karan.g@student.univ.edu',
        role: 'student',
        status: 'active',
        joinedAt: 'Aug 2, 2026',
        department: 'B.Tech CSE · Sem 5',
        initials: 'KG',
        color: 'bg-orange-600',
        streakDays: 5,
        quizzesTaken: 12,
        avgConfidence: 74,
        points: 980,
        globalRank: 21,
      },
      'Student@123',
    ),
    buildSeedUser(
      {
        id: '6',
        userCode: 'STU-2026-0901',
        name: 'Sneha Rao',
        email: 'sneha.rao@student.univ.edu',
        role: 'student',
        status: 'pending',
        joinedAt: 'Nov 3, 2026',
        department: 'M.Tech AI · Sem 1',
        initials: 'SR',
        color: 'bg-purple-600',
        streakDays: 1,
        quizzesTaken: 0,
        avgConfidence: 0,
        points: 0,
        globalRank: 50,
      },
      'Student@123',
    ),
    buildSeedUser(
      {
        id: '7',
        userCode: 'STU-2026-0710',
        name: 'Rahul Kumar',
        email: 'rahul.k@student.univ.edu',
        role: 'student',
        status: 'suspended',
        joinedAt: 'Aug 5, 2026',
        department: 'B.Tech CSE · Sem 3',
        initials: 'RK',
        color: 'bg-red-600',
        streakDays: 0,
        quizzesTaken: 2,
        avgConfidence: 50,
        points: 120,
        globalRank: 90,
      },
      'Student@123',
    ),
    buildSeedUser(
      {
        id: '8',
        userCode: 'FAC-2026-0190',
        name: 'Prof. A. Kumar',
        email: 'a.kumar@faculty.univ.edu',
        role: 'teacher',
        status: 'pending',
        joinedAt: 'Nov 1, 2026',
        department: 'Dept. of Electronics',
        initials: 'AK',
        color: 'bg-indigo-600',
        streakDays: 0,
        quizzesTaken: 0,
        avgConfidence: 0,
        points: 0,
        globalRank: 1,
      },
      'Teacher@123',
    ),
    buildSeedUser(
      {
        id: '9',
        userCode: 'ADM-2026-0001',
        name: 'Rohan Verma',
        email: 'r.verma@admin.univ.edu',
        role: 'admin',
        status: 'active',
        joinedAt: 'Jun 1, 2026',
        department: 'Platform Administration',
        initials: 'RV',
        color: 'bg-slate-700',
        streakDays: 0,
        quizzesTaken: 0,
        avgConfidence: 0,
        points: 0,
        globalRank: 1,
      },
      'Admin@123',
    ),
  ];
}

export function createSeedAuditLogs() {
  return [
    {
      id: 'audit-1',
      actor: 'Dr. Meera Iyer',
      actorType: 'teacher',
      action: 'Uploaded content',
      resource: 'Graph Theory.pdf',
      category: 'Content',
      time: '2 min ago',
      ip: '192.168.1.42',
      severity: 'info',
    },
    {
      id: 'audit-2',
      actor: 'System',
      actorType: 'system',
      action: 'Rate limit triggered',
      resource: 'user_5521',
      category: 'AI Engine',
      time: '18 min ago',
      ip: '—',
      severity: 'warning',
    },
    {
      id: 'audit-3',
      actor: 'Rohan Verma',
      actorType: 'admin',
      action: 'Approved teacher application',
      resource: 'Prof. A. Kumar',
      category: 'Authentication',
      time: '1 hr ago',
      ip: '10.0.0.1',
      severity: 'info',
    },
    {
      id: 'audit-4',
      actor: 'System',
      actorType: 'system',
      action: 'Nightly backup completed',
      resource: 'All databases',
      category: 'System',
      time: '3 hrs ago',
      ip: '—',
      severity: 'success',
    },
  ];
}

export function createSeedModerationItems() {
  return [
    {
      id: 'mod-1',
      title: 'Unit-3 Notes.pdf',
      type: 'document',
      by: 'user_2481',
      reportedBy: 'Dr. Meera Iyer',
      reason: 'Possible copyright infringement',
      details: 'Contains copyrighted textbook excerpts without attribution.',
      severity: 'high',
      reportedAt: '15 min ago',
      status: 'pending',
    },
    {
      id: 'mod-2',
      title: "Comment on 'DP Patterns'",
      type: 'comment',
      by: 'user_9932',
      reportedBy: 'Priya Nair',
      reason: 'Spam link detected',
      details: 'Comment contains external phishing link disguised as study material.',
      severity: 'high',
      reportedAt: '32 min ago',
      status: 'pending',
    },
    {
      id: 'mod-3',
      title: 'OS Cheatsheet.docx',
      type: 'document',
      by: 'user_1120',
      reportedBy: 'AI Content Filter',
      reason: 'Auto-flagged: low quality content',
      details: 'Document appears to be AI-generated without factual verification.',
      severity: 'medium',
      reportedAt: '2 hours ago',
      status: 'pending',
    },
  ];
}

export function createSeedQuizzes() {
  return [
    {
      id: 'q1',
      title: 'Dynamic Programming — Medium',
      subject: 'DSA',
      estimatedTime: '8 min',
      difficulty: 'Medium',
      status: 'pending',
      aiGenerated: false,
      questions: [
        {
          id: 'q1-1',
          prompt: 'Which property allows dynamic programming to reuse solutions to smaller cases?',
          options: ['Randomized partitioning', 'Overlapping subproblems', 'Greedy choice only', 'Independent inputs'],
          answerIndex: 1,
          explanation: 'Overlapping subproblems means the same smaller cases recur, so memoization or tabulation can reuse their results.',
        },
        {
          id: 'q1-2',
          prompt: 'What is the time complexity of memoized Fibonacci?',
          options: ['O(2^n)', 'O(n log n)', 'O(n)', 'O(1)'],
          answerIndex: 2,
          explanation: 'Each Fibonacci value is computed once, giving O(n) time.',
        },
        {
          id: 'q1-3',
          prompt: 'Which approach fills a DP table from smaller states toward larger states?',
          options: ['Tabulation', 'Backtracking', 'Random sampling', 'Branch prediction'],
          answerIndex: 0,
          explanation: 'Tabulation iteratively fills a table in an order where each state can use previously computed states.',
        },
      ],
    },
    {
      id: 'q2',
      title: 'DBMS Normalization (3NF/BCNF)',
      subject: 'DBMS',
      estimatedTime: '8 min',
      difficulty: 'Hard',
      status: 'pending',
      aiGenerated: false,
      questions: [
        {
          id: 'q2-1',
          prompt: 'A relation is in 3NF when it is in 2NF and has no transitive dependency of a non-key attribute on a:',
          options: ['Foreign key', 'Candidate key', 'View', 'Index'],
          answerIndex: 1,
          explanation: '3NF removes transitive dependencies of non-key attributes on candidate keys.',
        },
        {
          id: 'q2-2',
          prompt: 'Which anomaly can normalization help reduce?',
          options: ['Insertion anomaly', 'Clock drift', 'Packet collision', 'Deadlock starvation'],
          answerIndex: 0,
          explanation: 'Well-designed normalized relations reduce insertion, update, and deletion anomalies.',
        },
        {
          id: 'q2-3',
          prompt: 'What is the main purpose of a database index?',
          options: ['Speed up lookups', 'Guarantee atomicity', 'Compress every row', 'Replace primary keys'],
          answerIndex: 0,
          explanation: 'Indexes improve lookup performance, with additional storage and write-maintenance costs.',
        },
      ],
    },
    {
      id: 'q3',
      title: 'OS Deadlocks & Coffman Conditions',
      subject: 'Operating Systems',
      estimatedTime: '8 min',
      difficulty: 'Medium',
      status: 'pending',
      aiGenerated: false,
      questions: [
        {
          id: 'q3-1',
          prompt: 'How many necessary Coffman conditions must hold simultaneously for deadlock?',
          options: ['Two', 'Three', 'Four', 'Five'],
          answerIndex: 2,
          explanation: 'The four conditions are mutual exclusion, hold and wait, no preemption, and circular wait.',
        },
        {
          id: 'q3-2',
          prompt: 'Which strategy can prevent circular wait?',
          options: ['Impose a total order on resource acquisition', 'Increase the time quantum', 'Disable all interrupts', 'Use a larger cache'],
          answerIndex: 0,
          explanation: 'A consistent resource ordering prevents processes from forming a circular chain of waits.',
        },
        {
          id: 'q3-3',
          prompt: 'A process holds one resource while waiting for another. This is:',
          options: ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular buffering'],
          answerIndex: 1,
          explanation: 'Hold and wait is the condition where a process retains resources while requesting additional ones.',
        },
      ],
    },
    {
      id: 'q4',
      title: 'Graph Algorithms — BFS & DFS',
      subject: 'DSA',
      estimatedTime: '8 min',
      difficulty: 'Easy',
      status: 'completed',
      score: 83,
      attempts: 1,
      aiGenerated: false,
      questions: [
        {
          id: 'q4-1',
          prompt: 'Which data structure is typically used by BFS?',
          options: ['Queue', 'Stack', 'Heap', 'Hash map only'],
          answerIndex: 0,
          explanation: 'BFS uses a queue to explore nodes in increasing distance from the start.',
        },
        {
          id: 'q4-2',
          prompt: 'With an adjacency list, what is the time complexity of BFS?',
          options: ['O(V + E)', 'O(V²E)', 'O(log V)', 'O(E²)'],
          answerIndex: 0,
          explanation: 'Each vertex and edge is visited at most a constant number of times.',
        },
        {
          id: 'q4-3',
          prompt: 'DFS explores a graph by:',
          options: ['Visiting all neighbors at once', 'Following a path deeply before backtracking', 'Sorting every edge', 'Selecting the lowest-weight edge only'],
          answerIndex: 1,
          explanation: 'Depth-first search follows a branch until it cannot continue, then backtracks.',
        },
      ],
    },
    {
      id: 'q5',
      title: 'SQL Joins & Indexing',
      subject: 'DBMS',
      estimatedTime: '8 min',
      difficulty: 'Medium',
      status: 'completed',
      score: 70,
      attempts: 1,
      aiGenerated: false,
      questions: [
        {
          id: 'q5-1',
          prompt: 'Which join returns matching rows from both tables?',
          options: ['INNER JOIN', 'CROSS JOIN', 'FULL JOIN only', 'SELF JOIN only'],
          answerIndex: 0,
          explanation: 'INNER JOIN returns rows that satisfy the join condition in both tables.',
        },
        {
          id: 'q5-2',
          prompt: 'What is a common cost of adding an index?',
          options: ['More storage and slower writes', 'Loss of all constraints', 'Every read becomes slower', 'Tables cannot be joined'],
          answerIndex: 0,
          explanation: 'Indexes consume storage and must be maintained as rows are inserted, updated, or deleted.',
        },
        {
          id: 'q5-3',
          prompt: 'Which join keeps every row from the left table?',
          options: ['LEFT JOIN', 'INNER JOIN', 'CROSS JOIN', 'NATURAL JOIN'],
          answerIndex: 0,
          explanation: 'LEFT JOIN preserves all left-side rows and fills unmatched right-side columns with NULL.',
        },
      ],
    },
  ];
}

export function createSeedStudyGroups() {
  return [
    {
      id: 'group-dsa',
      name: 'cse-algo-prep-2026',
      subject: 'DSA',
      description: 'Competitive programming and algorithm interview prep for final-year students.',
      members: 18,
      memberIds: ['1'],
      online: 4,
      isPrivate: false,
      hot: true,
      tags: ['Algorithms', 'Competitive Programming'],
      messages: [
        { id: 'm1', name: 'Meera', text: 'Today: dynamic programming patterns at 5 PM.', createdAt: new Date().toISOString() },
        { id: 'm2', name: 'Aarav Sharma', text: 'I will bring the coin-change examples.', createdAt: new Date().toISOString() },
      ],
    },
    {
      id: 'group-dbms',
      name: 'dbms-revision-sem5',
      subject: 'DBMS',
      description: 'Normalization and SQL query practice for Semester 5 exams.',
      members: 12,
      memberIds: ['1'],
      online: 2,
      isPrivate: false,
      hot: false,
      tags: ['SQL', 'Normalization'],
      messages: [
        { id: 'm3', name: 'Rohan', text: 'Added a quick 3NF summary in the shared notes.', createdAt: new Date().toISOString() },
      ],
    },
    {
      id: 'group-os',
      name: 'os-deadlock-study',
      subject: 'Operating Systems',
      description: 'Study deadlocks, Banker’s algorithm, and process scheduling together.',
      members: 9,
      memberIds: [],
      online: 1,
      isPrivate: false,
      hot: false,
      tags: ['Deadlocks', 'Scheduling'],
      messages: [],
    },
    {
      id: 'group-projects',
      name: 'campus-builders',
      subject: 'Projects',
      description: 'A private peer group for sharing project ideas and getting feedback.',
      members: 7,
      memberIds: [],
      online: 0,
      isPrivate: true,
      hot: false,
      tags: ['Projects', 'Peer review'],
      messages: [],
    },
  ];
}

export function createSeedResources() {
  return [
    {
      id: 'notes-dsa',
      title: 'Data Structures & Algorithms',
      subject: 'DSA',
      type: 'TEXT',
      pages: 4,
      uploadedBy: 'Dr. Meera Iyer',
      updatedAt: '2026-12-10T09:00:00.000Z',
      starred: true,
      downloads: 0,
      content: [
        'Dynamic programming solves problems with overlapping subproblems and optimal substructure. Memoization stores results from recursive calls so each subproblem is evaluated once.',
        'For Fibonacci, the naive recursive algorithm takes O(2^n) time. Memoization or tabulation reduces the time complexity to O(n) and uses O(n) additional space.',
        'Breadth-first search explores a graph level by level using a queue. Depth-first search explores one path as far as possible before backtracking. Both run in O(V + E) time with adjacency lists.',
        'Dijkstra shortest paths uses a min-priority queue and works with non-negative edge weights. With a binary heap its complexity is O((V + E) log V).',
      ].join('\n\n'),
    },
    {
      id: 'notes-dbms',
      title: 'Database Systems & Normalization',
      subject: 'DBMS',
      type: 'TEXT',
      pages: 3,
      uploadedBy: 'Prof. R. Sharma',
      updatedAt: '2026-12-11T11:30:00.000Z',
      starred: false,
      downloads: 0,
      content: [
        'The ACID properties of database transactions are atomicity, consistency, isolation, and durability. Atomicity means a transaction either completes fully or has no effect.',
        'Third Normal Form requires a relation to be in 2NF and have no transitive dependency of a non-key attribute on a candidate key.',
        'A database index speeds up lookups at the cost of additional storage and slower writes. B-trees and B+ trees are common index structures.',
      ].join('\n\n'),
    },
    {
      id: 'notes-os',
      title: 'Operating Systems: Processes & Deadlocks',
      subject: 'Operating Systems',
      type: 'TEXT',
      pages: 3,
      uploadedBy: 'Dr. Meera Iyer',
      updatedAt: '2026-12-12T14:15:00.000Z',
      starred: true,
      downloads: 0,
      content: [
        'The four necessary Coffman conditions for deadlock are mutual exclusion, hold and wait, no preemption, and circular wait. Breaking any one condition prevents deadlock.',
        'A process scheduler chooses which ready process receives the CPU. Round Robin assigns each process a fixed time quantum and is commonly used in time-sharing systems.',
        'A semaphore is a synchronization primitive. The wait operation decrements its value and may block a process; signal increments the value and can wake a waiting process.',
      ].join('\n\n'),
    },
    {
      id: 'notes-networks',
      title: 'Computer Networks: TCP/IP',
      subject: 'Computer Networks',
      type: 'TEXT',
      pages: 3,
      uploadedBy: 'Prof. A. Kumar',
      updatedAt: '2026-12-13T08:45:00.000Z',
      starred: false,
      downloads: 0,
      content: [
        'TCP is connection-oriented and provides reliable, ordered delivery using acknowledgements and retransmission. UDP is connectionless and does not guarantee delivery or order.',
        'TCP congestion control adjusts the sending rate to reduce network overload. Slow start increases the congestion window exponentially until a threshold is reached.',
        'The OSI model has seven layers: physical, data link, network, transport, session, presentation, and application.',
      ].join('\n\n'),
    },
  ];
}

export function createDefaultWorkspace(isSeedStudent = false) {
  return {
    weakTopics: [
      { topic: 'Dynamic Programming', subject: 'DSA', mastery: 42 },
      { topic: 'Normalization (3NF/BCNF)', subject: 'DBMS', mastery: 55 },
      { topic: 'TCP Congestion Control', subject: 'Computer Networks', mastery: 61 },
    ],
    revisionPlan: [
      { id: 1, day: 'Today', task: 'Dynamic Programming — 45 min', done: isSeedStudent, pointsAwarded: isSeedStudent },
      { id: 2, day: 'Tomorrow', task: 'DBMS Normalization — 30 min', done: false, pointsAwarded: false },
      { id: 3, day: 'Wed', task: 'Networks recap quiz — 20 min', done: false, pointsAwarded: false },
    ],
    bookedSessions: [],
    notifications: [
      { id: 'n1', type: 'ai', title: 'Welcome to CampusHub AI', message: 'Explore quizzes, study groups, and AI doubt solving.', createdAt: new Date().toISOString(), read: false },
      { id: 'n2', type: 'study', title: 'Study group activity', message: 'Discussions are active in cse-algo-prep-2026.', createdAt: new Date().toISOString(), read: false },
    ],
    recentActivity: [
      { id: 'activity-1', label: 'Joined CampusHub AI', kind: 'study', createdAt: new Date().toISOString() },
    ],
    quizProgress: isSeedStudent
      ? {
          q4: { status: 'completed', score: 83, attempts: 1, lastAttemptAt: new Date().toISOString() },
          q5: { status: 'completed', score: 70, attempts: 1, lastAttemptAt: new Date().toISOString() },
        }
      : {},
  };
}
