import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-persistent-jwt-secret-key-for-campushub';
const { default: app, initializeBackend } = await import('../server.js');
const { createLiveSessionRecord } = await import('../src/data/persistence.js');

let server;
let baseUrl;
let teacherToken;
let studentToken;

test.before(async () => {
  await initializeBackend();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}/api`;
      resolve();
    });
  });

  const teacherLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'm.iyer@faculty.univ.edu', password: 'Teacher@123' }),
  });
  teacherToken = (await teacherLogin.json()).data.token;

  const studentLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'aarav.sharma@student.univ.edu', password: 'Student@123' }),
  });
  studentToken = (await studentLogin.json()).data.token;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('live session lifecycle: only teachers can create/record/end, students can join, use AI doubt bot, and watch recaps', async () => {
  // Normal student cannot create a live video session
  const studentCreateRes = await fetch(`${baseUrl}/live-sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Unauthorized Student Room',
      subject: 'DSA',
    }),
  });
  assert.equal(studentCreateRes.status, 403);

  // Teacher creates a live session with 2-day retention
  const createRes = await fetch(`${baseUrl}/live-sessions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${teacherToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: 'Dynamic Programming Memoization Live Class',
      subject: 'DSA',
      retentionDays: 2,
    }),
  });
  assert.equal(createRes.status, 201);
  const createdBody = await createRes.json();
  const session = createdBody.data;
  assert.equal(session.status, 'live');
  assert.equal(session.retentionDays, 2);
  assert.ok(session.roomCode.startsWith('CH-'));

  // Student joins by room code
  const joinRes = await fetch(`${baseUrl}/live-sessions/${session.roomCode}`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(joinRes.status, 200);
  assert.equal((await joinRes.json()).data.id, session.id);

  // Add transcript lines from BOTH Teacher and Student
  const trTeacher = await fetch(`${baseUrl}/live-sessions/${session.id}/transcript`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${teacherToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: 'Memoization caches overlapping Fibonacci subproblems so complexity drops to O(n).',
    }),
  });
  assert.equal(trTeacher.status, 201);
  assert.equal((await trTeacher.json()).data.role, 'teacher');

  const trStudent = await fetch(`${baseUrl}/live-sessions/${session.id}/transcript`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text: 'Does memoization use recursion plus a hash map or array table?',
    }),
  });
  assert.equal(trStudent.status, 201);
  assert.equal((await trStudent.json()).data.role, 'student');

  // Ask integrated AI Doubt Bot using vague question referring to Teacher + Student transcript + Web context
  const aiRes = await fetch(`${baseUrl}/live-sessions/${session.id}/ai-doubt`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      question: 'Explain what sir just explained and answer my question',
      includeWeb: true,
    }),
  });
  assert.equal(aiRes.status, 200);
  const aiBody = await aiRes.json();
  assert.ok(aiBody.data.result.answer.includes('## Direct Answer'));
  assert.equal(aiBody.data.result.transcriptSources.length, 2);
  assert.ok(Array.isArray(aiBody.data.result.webSources));
  assert.equal(aiBody.data.answerMessage.kind, 'ai-answer');

  // Upload recorded WebM video for 2-3 day student recap
  const fakeVideoBytes = Buffer.from('WEBM_DEMO_RECORDING_HEADER_BYTES');
  const form = new FormData();
  form.append('video', new Blob([fakeVideoBytes], { type: 'video/webm' }), 'class-recap.webm');
  form.append('retentionDays', '3');
  form.append('durationSec', '42');

  const recRes = await fetch(`${baseUrl}/live-sessions/${session.id}/recording`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
    body: form,
  });
  assert.equal(recRes.status, 201);
  const recBody = await recRes.json();
  assert.equal(recBody.data.hasRecording, true);
  assert.equal(recBody.data.retentionDays, 3);
  assert.equal(recBody.data.recording.durationSec, 42);

  // Fetch playback URL & stream video bytes with Range support
  const urlRes = await fetch(`${baseUrl}/live-sessions/${session.id}/recording/url`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(urlRes.status, 200);
  const urlBody = await urlRes.json();
  assert.ok(urlBody.data.url);

  const streamRes = await fetch(`${baseUrl}/live-sessions/${session.id}/recording/stream`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(streamRes.status, 200);
  const streamed = Buffer.from(await streamRes.arrayBuffer());
  assert.equal(streamed.toString('utf8'), 'WEBM_DEMO_RECORDING_HEADER_BYTES');

  // Normal student cannot end the live session
  const studentEndRes = await fetch(`${baseUrl}/live-sessions/${session.id}/end`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(studentEndRes.status, 403);

  // End live class & verify AI recap summary generated
  const endRes = await fetch(`${baseUrl}/live-sessions/${session.id}/end`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  assert.equal(endRes.status, 200);
  const endBody = await endRes.json();
  assert.equal(endBody.data.status, 'ended');
  assert.ok(endBody.data.aiSummary.length > 20);

  // Verify expired sessions (>3 days old) are automatically purged on list
  await createLiveSessionRecord({
    id: 'expired-session-demo',
    roomCode: 'CH-EXP001',
    title: 'Expired Old Class',
    subject: 'DSA',
    hostId: '3',
    hostName: 'Dr. Meera Iyer',
    hostRole: 'teacher',
    status: 'ended',
    startedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    endedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    retentionDays: 3,
    expiresAt: new Date(Date.now() - 1000).toISOString(),
    transcript: [],
    chatMessages: [],
    aiSummary: '',
    recording: null,
  });

  const listRes = await fetch(`${baseUrl}/live-sessions`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.ok(listBody.data.sessions.some((s) => s.id === session.id));
  assert.ok(!listBody.data.sessions.some((s) => s.id === 'expired-session-demo'));

  // Host deletes session and recording cleanly
  const delRes = await fetch(`${baseUrl}/live-sessions/${session.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  assert.equal(delRes.status, 200);
});

test('student session request appears on teacher dashboard and can launch a live video call', async () => {
  // Student books a session with Dr. Meera Iyer
  const bookRes = await fetch(`${baseUrl}/student/teachers/book`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${studentToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      teacherId: 'teacher-meera',
      slot: 'Today - 4:00 PM',
      topic: 'Recursion & DP live walkthrough',
    }),
  });
  assert.equal(bookRes.status, 201);
  const booking = (await bookRes.json()).data;
  assert.equal(booking.status, 'Pending');

  // Teacher sees the student's request in /api/teacher/session-requests
  const teacherListRes = await fetch(`${baseUrl}/teacher/session-requests`, {
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  assert.equal(teacherListRes.status, 200);
  const teacherReqs = (await teacherListRes.json()).data;
  assert.ok(teacherReqs.some((r) => r.id === booking.id && r.studentName === 'Aarav Sharma'));

  // Teacher launches a live call directly from the student request
  const startLiveRes = await fetch(`${baseUrl}/teacher/session-requests/${booking.id}/start-live`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${teacherToken}` },
  });
  assert.equal(startLiveRes.status, 201);
  const startedData = (await startLiveRes.json()).data;
  assert.equal(startedData.request.status, 'Accepted');
  assert.ok(startedData.liveSession.roomCode.startsWith('CH-'));

  // Student's session requests reflect Accepted status + live roomCode
  const studentListRes = await fetch(`${baseUrl}/student/teachers/sessions`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert.equal(studentListRes.status, 200);
  const studentReqs = (await studentListRes.json()).data;
  const matched = studentReqs.find((r) => r.id === booking.id);
  assert.equal(matched.status, 'Accepted');
  assert.equal(matched.roomCode, startedData.liveSession.roomCode);
});
