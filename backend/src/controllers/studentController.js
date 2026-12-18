import {
  createQuizRecord,
  createSessionRequestRecord,
  createStudyGroupRecord,
  findQuizById,
  findStudyGroupById,
  getStudentWorkspace,
  listQuizzes,
  listSessionRequests,
  listStudyGroups,
  saveStudentWorkspace,
  saveStudyGroupRecord,
} from '../data/persistence.js';
import { computeInitials, listAllUsers, updatePersistedUser } from '../data/usersStore.js';
import { notifyUser } from '../services/liveSignalingService.js';
import {
  createResource,
  getResourcePdfFile,
  listResources,
  markResourceDownloaded,
  setResourceStarred,
} from '../services/doubtSolverService.js';
import { createChatCompletion } from '../services/openAiService.js';

const teachers = [
  {
    id: 'teacher-meera',
    name: 'Dr. Meera Iyer',
    email: 'm.iyer@faculty.univ.edu',
    initials: 'MI',
    department: 'Computer Science',
    subjects: ['Algorithms', 'Data Structures', 'Discrete Math'],
    rating: 4.9,
    reviews: 128,
    studentsHelped: 214,
    sessions: 47,
    bio: 'Makes challenging algorithm concepts practical through worked examples.',
    availableSlots: ['Today - 4:00 PM', 'Tomorrow - 11:00 AM'],
  },
  {
    id: 'teacher-rohan',
    name: 'Prof. R. Sharma',
    email: 'r.sharma@faculty.univ.edu',
    initials: 'RS',
    department: 'Computer Science',
    subjects: ['DBMS', 'SQL', 'Data Warehousing'],
    rating: 4.7,
    reviews: 93,
    studentsHelped: 178,
    sessions: 35,
    bio: 'Database systems faculty with a focus on query design and normalization.',
    availableSlots: ['Tomorrow - 10:00 AM', 'Thu - 2:00 PM'],
  },
  {
    id: 'teacher-anil',
    name: 'Prof. A. Kumar',
    email: 'a.kumar@faculty.univ.edu',
    initials: 'AK',
    department: 'Computer Science',
    subjects: ['Computer Networks', 'Network Security', 'OSI Model'],
    rating: 4.6,
    reviews: 72,
    studentsHelped: 145,
    sessions: 29,
    bio: 'Helps students connect networking theory to real protocol behavior.',
    availableSlots: ['Wed - 2:00 PM', 'Fri - 12:00 PM'],
  },
];

async function getAllAvailableTeachers() {
  const users = await listAllUsers();
  const byEmail = new Map(teachers.map((t) => [t.email.toLowerCase(), t]));
  const registeredTeachers = users
    .filter((u) => u.role === 'teacher' && u.status === 'active' && !byEmail.has(u.email.toLowerCase()))
    .map((u) => ({
      id: String(u.id),
      name: u.name,
      email: u.email,
      initials: u.initials || computeInitials(u.name),
      department: u.department || 'Faculty Member',
      subjects: ['Course Mentoring', 'Doubt Solving'],
      rating: 4.8,
      reviews: 12,
      studentsHelped: 25,
      sessions: 10,
      bio: `${u.name} is available for live 1-on-1 doubt solving sessions.`,
      availableSlots: ['Today - 4:00 PM', 'Tomorrow - 11:00 AM'],
    }));
  return [...teachers, ...registeredTeachers];
}

const weeklyHours = [
  { day: 'Mon', hours: 2.5 },
  { day: 'Tue', hours: 3 },
  { day: 'Wed', hours: 1.5 },
  { day: 'Thu', hours: 4 },
  { day: 'Fri', hours: 2 },
  { day: 'Sat', hours: 2.5 },
  { day: 'Sun', hours: 1 },
];

function fail(res, status, message) {
  return res.status(status).json({ success: false, message });
}

function isNonEmptyString(value, maxLength = 200) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= maxLength;
}

function addActivity(workspace, label, kind) {
  workspace.recentActivity = workspace.recentActivity || [];
  workspace.recentActivity.unshift({
    id: `activity-${Date.now()}`,
    label,
    kind,
    createdAt: new Date().toISOString(),
  });
  workspace.recentActivity.splice(8);
}

function addNotification(workspace, type, title, message) {
  workspace.notifications = workspace.notifications || [];
  workspace.notifications.unshift({
    id: `notification-${Date.now()}`,
    type,
    title,
    message,
    createdAt: new Date().toISOString(),
    read: false,
  });
}

function publicGroup(group, userId) {
  const { messages = [], memberIds = [], _id, __v, groupId, ...summary } = group;
  const id = group.id || groupId;
  const isJoined = memberIds.includes(String(userId));
  return {
    ...summary,
    id,
    isJoined,
    messageCount: messages.length,
    lastActivity: messages.at(-1)?.createdAt || null,
  };
}

function mergeQuizWithProgress(quiz, workspace) {
  const id = quiz.id || quiz.quizId;
  const progress = workspace.quizProgress?.[id];
  return {
    ...quiz,
    id,
    status: progress?.status || quiz.status || 'pending',
    score: progress?.score ?? quiz.score,
    attempts: progress?.attempts ?? quiz.attempts ?? 0,
    lastAttemptAt: progress?.lastAttemptAt || quiz.lastAttemptAt || null,
  };
}

function publicQuiz(quiz, includeQuestions = false) {
  const { questions = [], _id, __v, quizId, ...summary } = quiz;
  return {
    ...summary,
    id: quiz.id || quizId,
    questions: questions.length,
    questionCount: questions.length,
    ...(includeQuestions
      ? {
          items: questions.map(({ answerIndex, ...question }) => question),
        }
      : {}),
  };
}

export const getDashboard = async (req, res, next) => {
  try {
    const user = req.user;
    const workspace = await getStudentWorkspace(user);
    const studentRequests = await listSessionRequests({ studentId: user.id });
    const upcomingSessions = studentRequests
      .filter((r) => r.status !== 'Declined')
      .map((r) => ({
        id: r.id,
        teacherId: r.teacherId,
        teacherName: r.teacherName,
        slot: r.slot,
        topic: r.topic,
        status: r.status,
        roomCode: r.roomCode || null,
        bookedAt: r.bookedAt,
      }));
    const profile = {
      id: user.userCode || String(user.id),
      name: user.name,
      email: user.email,
      role: user.role,
      detail: user.department || 'B.Tech CSE · Sem 1',
      streakDays: user.streakDays ?? 1,
      quizzesTaken: user.quizzesTaken ?? 0,
      avgConfidence: user.avgConfidence ?? 0,
      points: user.points ?? 0,
      globalRank: user.globalRank ?? 25,
    };

    return res.json({
      success: true,
      data: {
        profile,
        weakTopics: workspace.weakTopics || [],
        revisionPlan: workspace.revisionPlan || [],
        recentActivity: (workspace.recentActivity || []).slice(0, 5),
        upcomingSessions,
        stats: {
          streak: `${profile.streakDays} days`,
          quizzesTaken: profile.quizzesTaken,
          avgConfidence: `${profile.avgConfidence}%`,
          points: profile.points,
          rank: `#${profile.globalRank}`,
        },
        recommendations: (workspace.weakTopics || []).map((topic) => ({
          ...topic,
          action: topic.mastery < 50 ? 'Start a focused practice set' : 'Review and test your progress',
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateRevisionTask = async (req, res, next) => {
  try {
    const user = req.user;
    const workspace = await getStudentWorkspace(user);
    const task = (workspace.revisionPlan || []).find((item) => String(item.id) === req.params.id);
    if (!task) return fail(res, 404, 'Revision task was not found.');
    if (typeof req.body?.done !== 'boolean') return fail(res, 400, 'A boolean done value is required.');

    const wasDone = task.done;
    task.done = req.body.done;
    let nextPoints = user.points ?? 0;

    if (!wasDone && task.done && !task.pointsAwarded) {
      nextPoints += 15;
      task.pointsAwarded = true;
      addActivity(workspace, `Completed revision task: ${task.task}`, 'study');
      await updatePersistedUser(user.id, { points: nextPoints });
    }

    await saveStudentWorkspace(user.id, workspace);
    return res.json({ success: true, data: task, points: nextPoints });
  } catch (error) {
    return next(error);
  }
};

export const regeneratePlan = async (req, res, next) => {
  try {
    const user = req.user;
    const workspace = await getStudentWorkspace(user);
    const topics = (workspace.weakTopics || []).slice().sort((a, b) => a.mastery - b.mastery);
    workspace.revisionPlan = topics.slice(0, 3).map((topic, index) => ({
      id: Date.now() + index,
      day: ['Today', 'Tomorrow', 'Wed'][index],
      task: `${topic.topic} — ${index === 0 ? 45 : 30} min`,
      done: false,
      pointsAwarded: false,
    }));
    await saveStudentWorkspace(user.id, workspace);
    return res.json({ success: true, data: workspace.revisionPlan });
  } catch (error) {
    return next(error);
  }
};

export const getQuizzes = async (req, res, next) => {
  try {
    const workspace = await getStudentWorkspace(req.user);
    const allQuizzes = await listQuizzes();
    const result = allQuizzes.map((quiz) => publicQuiz(mergeQuizWithProgress(quiz, workspace)));
    return res.json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const getQuiz = async (req, res, next) => {
  try {
    const quiz = await findQuizById(req.params.id);
    if (!quiz) return fail(res, 404, 'Quiz was not found.');
    const workspace = await getStudentWorkspace(req.user);
    return res.json({ success: true, data: publicQuiz(mergeQuizWithProgress(quiz, workspace), true) });
  } catch (error) {
    return next(error);
  }
};

export const generateQuiz = async (req, res, next) => {
  const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : '';
  const difficulty = typeof req.body?.difficulty === 'string' ? req.body.difficulty : 'Medium';
  if (!isNonEmptyString(topic, 100)) return fail(res, 400, 'Enter a topic of up to 100 characters.');
  if (!['Easy', 'Medium', 'Hard'].includes(difficulty)) return fail(res, 400, 'Difficulty must be Easy, Medium, or Hard.');

  try {
    const generated = await createChatCompletion({
      system: 'Create a short educational multiple-choice quiz. Return a JSON object with a questions array. Each question must have prompt, options (exactly four strings), answerIndex (0-3), and explanation. Keep answers accurate and explanations concise.',
      user: `Create three ${difficulty.toLowerCase()} questions about ${topic}.`,
      json: true,
      maxTokens: 1100,
    });

    let questions;
    if (generated) {
      const parsed = JSON.parse(generated);
      questions = parsed.questions;
      if (
        !Array.isArray(questions) ||
        questions.length < 2 ||
        questions.length > 5 ||
        questions.some((question) =>
          !isNonEmptyString(question.prompt, 300) ||
          !Array.isArray(question.options) ||
          question.options.length !== 4 ||
          question.options.some((option) => !isNonEmptyString(option, 200)) ||
          !Number.isInteger(question.answerIndex) ||
          question.answerIndex < 0 ||
          question.answerIndex > 3 ||
          !isNonEmptyString(question.explanation, 500),
        )
      ) {
        return fail(res, 502, 'The AI provider returned an invalid quiz. Please try again.');
      }
      questions = questions.map((question, index) => ({ ...question, id: `generated-${Date.now()}-${index}` }));
    } else {
      const existingQuizzes = await listQuizzes();
      const terms = topic.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
      const matching = existingQuizzes
        .flatMap((quiz) => (quiz.questions || []).map((question) => ({ quiz, question })))
        .filter(({ quiz, question }) =>
          terms.some((term) =>
            `${quiz.title} ${quiz.subject} ${question.prompt} ${question.explanation}`.toLowerCase().includes(term),
          ),
        )
        .map(({ question }) => question)
        .slice(0, 3);
      if (matching.length < 2) {
        return fail(res, 422, 'No matching local question set is available. Set OPENAI_API_KEY to generate a quiz for this topic.');
      }
      questions = matching.map((question, index) => ({
        ...question,
        id: `generated-${Date.now()}-${index}`,
      }));
    }

    const quiz = {
      id: `quiz-${Date.now()}`,
      title: `${topic} — ${difficulty}`,
      subject: topic,
      estimatedTime: `${questions.length * 3} min`,
      difficulty,
      status: 'pending',
      aiGenerated: Boolean(generated),
      createdBy: req.user?.id || null,
      questions,
    };
    await createQuizRecord(quiz);

    const workspace = await getStudentWorkspace(req.user);
    addActivity(workspace, `Created a ${difficulty.toLowerCase()} quiz on ${topic}`, 'quiz');
    await saveStudentWorkspace(req.user.id, workspace);

    return res.status(201).json({ success: true, data: publicQuiz(quiz) });
  } catch (error) {
    return next(error);
  }
};

export const submitQuiz = async (req, res, next) => {
  try {
    const quiz = await findQuizById(req.params.id);
    if (!quiz) return fail(res, 404, 'Quiz was not found.');
    const { answers } = req.body || {};
    if (!Array.isArray(answers) || answers.length !== quiz.questions.length) {
      return fail(res, 400, `Submit one answer for each of the ${quiz.questions.length} questions.`);
    }

    const answerById = new Map();
    for (const answer of answers) {
      if (
        !answer ||
        typeof answer.questionId !== 'string' ||
        !Number.isInteger(answer.selectedIndex) ||
        answer.selectedIndex < 0 ||
        answer.selectedIndex > 3
      ) {
        return fail(res, 400, 'Each answer needs a questionId and a valid selectedIndex.');
      }
      if (answerById.has(answer.questionId)) return fail(res, 400, 'Duplicate answers are not allowed.');
      answerById.set(answer.questionId, answer.selectedIndex);
    }

    const expectedIds = new Set(quiz.questions.map((question) => question.id));
    if (answerById.size !== expectedIds.size || [...answerById.keys()].some((id) => !expectedIds.has(id))) {
      return fail(res, 400, 'Answers do not match this quiz.');
    }

    const correctCount = quiz.questions.reduce(
      (total, question) => total + Number(answerById.get(question.id) === question.answerIndex),
      0,
    );
    const score = Math.round((correctCount / quiz.questions.length) * 100);

    const user = req.user;
    const workspace = await getStudentWorkspace(user);
    workspace.quizProgress = workspace.quizProgress || {};
    const prevProgress = workspace.quizProgress[quiz.id];
    const wasFirstAttempt = !prevProgress?.attempts;

    workspace.quizProgress[quiz.id] = {
      status: 'completed',
      score,
      attempts: (prevProgress?.attempts || 0) + 1,
      lastAttemptAt: new Date().toISOString(),
    };

    const pointsAwarded = correctCount * 10 + (wasFirstAttempt ? 5 : 0);
    const nextPoints = (user.points || 0) + pointsAwarded;
    const nextQuizzesTaken = (user.quizzesTaken || 0) + 1;
    const prevConf = user.avgConfidence || score;
    const nextConfidence = Math.round((prevConf + score) / 2);

    await updatePersistedUser(user.id, {
      points: nextPoints,
      quizzesTaken: nextQuizzesTaken,
      avgConfidence: nextConfidence,
    });

    const feedback = quiz.questions.map((question) => ({
      questionId: question.id,
      correctIndex: question.answerIndex,
      selectedIndex: answerById.get(question.id),
      isCorrect: answerById.get(question.id) === question.answerIndex,
      explanation: question.explanation,
    }));

    const weakest = (workspace.weakTopics || []).find(
      (topic) => topic.subject.toLowerCase() === quiz.subject.toLowerCase(),
    );
    if (weakest) {
      weakest.mastery = Math.min(100, Math.max(0, weakest.mastery + (score >= 70 ? 4 : -2)));
    }

    addActivity(workspace, `Scored ${score}% on ${quiz.title}`, 'quiz');
    addNotification(workspace, 'quiz', 'Quiz results are ready', `You scored ${score}% on ${quiz.title}.`);
    await saveStudentWorkspace(user.id, workspace);

    return res.json({
      success: true,
      data: {
        quiz: publicQuiz(mergeQuizWithProgress(quiz, workspace)),
        score,
        correctCount,
        total: quiz.questions.length,
        pointsAwarded,
        feedback,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getTeachers = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').toLowerCase();
    const subject = String(req.query.subject || '').toLowerCase();
    const availableOnly = req.query.availableOnly === 'true';
    const allTeachers = await getAllAvailableTeachers();
    const result = allTeachers.filter((teacher) => {
      const matchesSearch = !search || `${teacher.name} ${teacher.department} ${teacher.subjects.join(' ')}`.toLowerCase().includes(search);
      const matchesSubject = !subject || teacher.subjects.some((item) => item.toLowerCase().includes(subject));
      const matchesAvailability = !availableOnly || teacher.availableSlots.length > 0;
      return matchesSearch && matchesSubject && matchesAvailability;
    });
    return res.json({
      success: true,
      data: result.map((teacher) => ({ ...teacher, isAvailable: teacher.availableSlots.length > 0 })),
    });
  } catch (error) {
    return next(error);
  }
};

export const getTeacherSessions = async (req, res, next) => {
  try {
    const requests = await listSessionRequests({ studentId: req.user.id });
    return res.json({ success: true, data: requests });
  } catch (error) {
    return next(error);
  }
};

export const bookTeacherSession = async (req, res, next) => {
  try {
    const { teacherId, slot, topic } = req.body || {};
    const allTeachers = await getAllAvailableTeachers();
    const teacher = allTeachers.find(
      (item) => item.id === String(teacherId) || item.email?.toLowerCase() === String(teacherId).toLowerCase(),
    );
    if (!teacher) return fail(res, 404, 'Teacher was not found.');
    if (!isNonEmptyString(slot, 100) || !teacher.availableSlots.includes(slot)) {
      return fail(res, 400, 'Choose an available time slot for this teacher.');
    }
    if (topic !== undefined && topic !== '' && !isNonEmptyString(topic, 120)) {
      return fail(res, 400, 'Topic must be 1–120 characters.');
    }

    const newBooking = {
      id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: String(req.user.id),
      studentName: req.user.name,
      studentInitials: req.user.initials || computeInitials(req.user.name),
      studentEmail: req.user.email,
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherEmail: teacher.email || '',
      slot,
      topic: typeof topic === 'string' && topic.trim() ? topic.trim() : 'Course doubt clearing',
      bookedAt: new Date().toISOString(),
      status: 'Pending',
      liveSessionId: null,
      roomCode: null,
    };

    await createSessionRequestRecord(newBooking);

    const workspace = await getStudentWorkspace(req.user);
    workspace.bookedSessions = workspace.bookedSessions || [];
    workspace.bookedSessions.unshift(newBooking);
    addActivity(workspace, `Requested a session with ${teacher.name}`, 'session');
    addNotification(workspace, 'session', 'Session request sent', `${teacher.name} will review your request for ${slot}.`);
    await saveStudentWorkspace(req.user.id, workspace);

    // Push real-time event to the teacher's active browser tab
    notifyUser(
      { email: teacher.email || null, userId: teacher.id, role: 'teacher' },
      { type: 'session-request', request: newBooking },
    );

    return res.status(201).json({ success: true, data: newBooking });
  } catch (error) {
    return next(error);
  }
};

export const getStudyGroups = async (req, res, next) => {
  try {
    const groups = await listStudyGroups();
    return res.json({
      success: true,
      data: groups.map((group) => publicGroup(group, req.user.id)),
    });
  } catch (error) {
    return next(error);
  }
};

export const createStudyGroup = async (req, res, next) => {
  try {
    const { name, subject, description } = req.body || {};
    if (!isNonEmptyString(name, 60)) return fail(res, 400, 'Group name must be 1–60 characters.');
    if (!isNonEmptyString(subject, 60)) return fail(res, 400, 'Subject must be 1–60 characters.');
    if (!isNonEmptyString(description, 240)) return fail(res, 400, 'Description must be 1–240 characters.');

    const normalizedName = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!normalizedName) return fail(res, 400, 'Group name must include at least one letter or number.');

    const newGroup = {
      id: `group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: normalizedName,
      subject: subject.trim(),
      description: description.trim(),
      members: 1,
      memberIds: [String(req.user.id)],
      online: 1,
      isPrivate: false,
      hot: false,
      tags: [subject.trim()],
      messages: [],
    };
    await createStudyGroupRecord(newGroup);

    const workspace = await getStudentWorkspace(req.user);
    addActivity(workspace, `Created the ${newGroup.name} study group`, 'group');
    await saveStudentWorkspace(req.user.id, workspace);

    return res.status(201).json({ success: true, data: publicGroup(newGroup, req.user.id) });
  } catch (error) {
    return next(error);
  }
};

export const updateGroupMembership = async (req, res, next) => {
  try {
    const group = await findStudyGroupById(req.params.id);
    if (!group) return fail(res, 404, 'Study group was not found.');
    if (group.isPrivate) return fail(res, 403, 'This private group requires an invitation.');
    if (typeof req.body?.joined !== 'boolean') return fail(res, 400, 'A boolean joined value is required.');

    group.memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    const uid = String(req.user.id);
    const currentlyJoined = group.memberIds.includes(uid);

    if (currentlyJoined !== req.body.joined) {
      if (req.body.joined) {
        group.memberIds.push(uid);
        group.members = (group.members || 0) + 1;
      } else {
        group.memberIds = group.memberIds.filter((id) => id !== uid);
        group.members = Math.max(0, (group.members || 0) - 1);
      }
      await saveStudyGroupRecord(group);

      const workspace = await getStudentWorkspace(req.user);
      addActivity(workspace, `${req.body.joined ? 'Joined' : 'Left'} the ${group.name} study group`, 'group');
      await saveStudentWorkspace(req.user.id, workspace);
    }

    return res.json({ success: true, data: publicGroup(group, req.user.id) });
  } catch (error) {
    return next(error);
  }
};

export const getGroupMessages = async (req, res, next) => {
  try {
    const group = await findStudyGroupById(req.params.id);
    if (!group) return fail(res, 404, 'Study group was not found.');
    const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    if (!memberIds.includes(String(req.user.id))) {
      return fail(res, 403, 'Join this group before viewing its messages.');
    }
    return res.json({ success: true, data: group.messages || [] });
  } catch (error) {
    return next(error);
  }
};

export const createGroupMessage = async (req, res, next) => {
  try {
    const group = await findStudyGroupById(req.params.id);
    if (!group) return fail(res, 404, 'Study group was not found.');
    const memberIds = Array.isArray(group.memberIds) ? group.memberIds : [];
    if (!memberIds.includes(String(req.user.id))) {
      return fail(res, 403, 'Join this group before sending messages.');
    }
    const text = req.body?.text;
    if (!isNonEmptyString(text, 500)) return fail(res, 400, 'Message must be 1–500 characters.');

    const message = {
      id: `message-${Date.now()}`,
      name: req.user.name,
      text: text.trim(),
      createdAt: new Date().toISOString(),
    };
    group.messages = Array.isArray(group.messages) ? group.messages : [];
    group.messages.push(message);
    await saveStudyGroupRecord(group);

    const workspace = await getStudentWorkspace(req.user);
    addActivity(workspace, `Posted in ${group.name}`, 'group');
    await saveStudentWorkspace(req.user.id, workspace);

    return res.status(201).json({ success: true, data: message });
  } catch (error) {
    return next(error);
  }
};

export const getAnalytics = async (req, res, next) => {
  try {
    const user = req.user;
    const workspace = await getStudentWorkspace(user);
    const allQuizzes = await listQuizzes();

    const subjectMastery = [
      { subject: 'DSA', mastery: 72, change: 5 },
      { subject: 'DBMS', mastery: 61, change: -3 },
      { subject: 'Operating Systems', mastery: 55, change: 8 },
      { subject: 'Computer Networks', mastery: 68, change: 2 },
      { subject: 'Mathematics', mastery: 80, change: 1 },
    ];
    for (const weakTopic of workspace.weakTopics || []) {
      const subject = subjectMastery.find((item) => item.subject === weakTopic.subject);
      if (subject) subject.mastery = weakTopic.mastery;
    }

    const merged = allQuizzes.map((q) => mergeQuizWithProgress(q, workspace));
    const completed = merged.filter((quiz) => quiz.status === 'completed' && Number.isFinite(quiz.score));
    const overallMastery = completed.length
      ? Math.round(completed.reduce((sum, quiz) => sum + quiz.score, 0) / completed.length)
      : 0;

    return res.json({
      success: true,
      data: {
        weeklyHours,
        subjectMastery,
        overallMastery,
        studyStreak: user.streakDays ?? 1,
        quizzesCompleted: completed.length,
        averageQuizScore: overallMastery,
        totalStudyHours: weeklyHours.reduce((sum, item) => sum + item.hours, 0),
        quizHistory: completed
          .map((quiz) => ({
            id: quiz.id,
            title: quiz.title,
            subject: quiz.subject,
            score: quiz.score,
            difficulty: quiz.difficulty,
            date: quiz.lastAttemptAt || null,
          }))
          .slice(0, 5),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getStudentResources = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').toLowerCase();
    const subject = String(req.query.subject || '').toLowerCase();
    const starredOnly = req.query.starred === 'true';
    const allResources = await listResources();
    const result = allResources.filter((resource) => {
      const matchesSearch = !search || `${resource.title} ${resource.subject}`.toLowerCase().includes(search);
      const matchesSubject = !subject || resource.subject.toLowerCase() === subject;
      return matchesSearch && matchesSubject && (!starredOnly || resource.starred);
    });
    return res.json({ success: true, data: result });
  } catch (error) {
    return next(error);
  }
};

export const uploadStudentResource = async (req, res, next) => {
  try {
    const { title, subject, content } = req.body || {};
    if (!isNonEmptyString(title, 100)) return fail(res, 400, 'Resource title must be 1–100 characters.');
    if (!isNonEmptyString(subject, 60)) return fail(res, 400, 'Subject must be 1–60 characters.');
    if (!isNonEmptyString(content, 250000)) return fail(res, 400, 'Add text content up to 250,000 characters.');

    const resource = await createResource({
      title: title.trim(),
      subject: subject.trim(),
      content: content.trim(),
      uploadedBy: req.user?.name || 'CampusHub User',
    });

    const workspace = await getStudentWorkspace(req.user);
    addActivity(workspace, `Uploaded notes: ${resource.title}`, 'resource');
    addNotification(workspace, 'resource', 'Notes added to your library', `${resource.title} is now searchable in the Knowledge Base.`);
    await saveStudentWorkspace(req.user.id, workspace);

    return res.status(201).json({ success: true, data: resource });
  } catch (error) {
    return next(error);
  }
};

export const toggleStudentResourceStar = async (req, res, next) => {
  try {
    if (typeof req.body?.starred !== 'boolean') return fail(res, 400, 'A boolean starred value is required.');
    const resource = await setResourceStarred(req.params.id, req.body.starred);
    if (!resource) return fail(res, 404, 'Resource was not found.');
    return res.json({ success: true, data: resource });
  } catch (error) {
    return next(error);
  }
};

export const downloadStudentResource = async (req, res, next) => {
  try {
    const resource = await markResourceDownloaded(req.params.id);
    if (!resource) return fail(res, 404, 'Resource was not found.');
    return res.json({ success: true, data: resource });
  } catch (error) {
    return next(error);
  }
};

export const getStudentResourcePdfFile = async (req, res, next) => {
  try {
    const fileInfo = await getResourcePdfFile(req.params.id);
    if (!fileInfo) return fail(res, 404, 'Original PDF file is not available for this resource.');
    if (req.query.download === 'true') {
      await markResourceDownloaded(req.params.id);
    }
    const disposition = req.query.download === 'true' ? 'attachment' : 'inline';
    const safeFileName = String(fileInfo.fileName || 'document.pdf').replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeFileName}"`);
    if (fileInfo.filePath) {
      return res.sendFile(fileInfo.filePath);
    }
    return res.send(fileInfo.buffer);
  } catch (error) {
    return next(error);
  }
};

export const getAchievements = async (req, res, next) => {
  try {
    const user = req.user;
    const workspace = await getStudentWorkspace(user);
    const allQuizzes = await listQuizzes();
    const allGroups = await listStudyGroups();

    const completedQuizzes = allQuizzes
      .map((q) => mergeQuizWithProgress(q, workspace))
      .filter((quiz) => quiz.status === 'completed').length;
    const joinedGroups = allGroups.filter((group) =>
      (group.memberIds || []).includes(String(user.id)),
    ).length;

    const streakDays = user.streakDays ?? 1;
    const points = user.points ?? 0;
    const globalRank = user.globalRank ?? 25;

    const achievements = [
      { id: 'streak-7', title: 'Consistency Champion', description: 'Study for seven days in a row.', icon: 'flame', color: 'orange', progress: Math.min(7, streakDays), target: 7, unlocked: streakDays >= 7 },
      { id: 'quiz-10', title: 'Quiz Explorer', description: 'Complete ten practice quizzes.', icon: 'target', color: 'blue', progress: Math.min(10, completedQuizzes), target: 10, unlocked: completedQuizzes >= 10 },
      { id: 'points-2500', title: 'Point Collector', description: 'Earn 2,500 learning points.', icon: 'star', color: 'mint', progress: Math.min(2500, points), target: 2500, unlocked: points >= 2500 },
      { id: 'community-3', title: 'Peer Learner', description: 'Join three study groups.', icon: 'users', color: 'purple', progress: Math.min(3, joinedGroups), target: 3, unlocked: joinedGroups >= 3 },
    ];
    return res.json({
      success: true,
      data: {
        achievements,
        summary: {
          points,
          rank: globalRank,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getNotifications = async (req, res, next) => {
  try {
    const workspace = await getStudentWorkspace(req.user);
    return res.json({ success: true, data: workspace.notifications || [] });
  } catch (error) {
    return next(error);
  }
};

export const updateNotification = async (req, res, next) => {
  try {
    const workspace = await getStudentWorkspace(req.user);
    const notification = (workspace.notifications || []).find((item) => item.id === req.params.id);
    if (!notification) return fail(res, 404, 'Notification was not found.');
    if (typeof req.body?.read !== 'boolean') return fail(res, 400, 'A boolean read value is required.');
    notification.read = req.body.read;
    await saveStudentWorkspace(req.user.id, workspace);
    return res.json({ success: true, data: notification });
  } catch (error) {
    return next(error);
  }
};

export const markAllNotificationsRead = async (req, res, next) => {
  try {
    const workspace = await getStudentWorkspace(req.user);
    workspace.notifications = (workspace.notifications || []).map((n) => ({ ...n, read: true }));
    await saveStudentWorkspace(req.user.id, workspace);
    return res.json({ success: true, data: workspace.notifications });
  } catch (error) {
    return next(error);
  }
};

export const deleteNotification = async (req, res, next) => {
  try {
    const workspace = await getStudentWorkspace(req.user);
    const before = (workspace.notifications || []).length;
    workspace.notifications = (workspace.notifications || []).filter((n) => n.id !== req.params.id);
    if (workspace.notifications.length === before) {
      return fail(res, 404, 'Notification was not found.');
    }
    await saveStudentWorkspace(req.user.id, workspace);
    return res.json({ success: true, data: null });
  } catch (error) {
    return next(error);
  }
};
