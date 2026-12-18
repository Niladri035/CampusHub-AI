import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-persistent-jwt-secret-key-for-campushub';
const { default: app, initializeBackend } = await import('../server.js');

let server;
let baseUrl;

test.before(async () => {
  await initializeBackend();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('public health, features, and auth config endpoints work cleanly', async () => {
  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const healthBody = await healthRes.json();
  assert.equal(healthBody.status, 'ok');
  assert.ok(healthBody.database);

  const featuresRes = await fetch(`${baseUrl}/backend/features`);
  assert.equal(featuresRes.status, 200);
  const body = await featuresRes.json();
  assert.ok(body.data.features.some((f) => f.endpoint === '/api/auth'));

  const authCfg = await fetch(`${baseUrl}/auth/config`);
  assert.equal(authCfg.status, 200);

  const notFound = await fetch(`${baseUrl}/non-existent-route`);
  assert.equal(notFound.status, 404);
  const nfBody = await notFound.json();
  assert.equal(nfBody.success, false);
});

test('protected endpoints reject unauthenticated requests with 401', async () => {
  const meRes = await fetch(`${baseUrl}/auth/me`);
  assert.equal(meRes.status, 401);

  const studentRes = await fetch(`${baseUrl}/student/dashboard`);
  assert.equal(studentRes.status, 401);

  const adminRes = await fetch(`${baseUrl}/admin/overview`);
  assert.equal(adminRes.status, 401);

  const doubtRes = await fetch(`${baseUrl}/doubt-solver`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question: 'What is DP?' }),
  });
  assert.equal(doubtRes.status, 401);
});

test('login validates credentials, account status, and role, then logout revokes token', async () => {
  // Invalid password
  const badLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'aarav.sharma@student.univ.edu', password: 'WrongPassword' }),
  });
  assert.equal(badLogin.status, 401);

  // Pending user rejected
  const pendingLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'sneha.rao@student.univ.edu', password: 'Student@123' }),
  });
  assert.equal(pendingLogin.status, 403);

  // Suspended user rejected
  const suspendedLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'rahul.k@student.univ.edu', password: 'Student@123' }),
  });
  assert.equal(suspendedLogin.status, 403);

  // Valid student login
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'STU-2026-0842', password: 'Student@123' }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.equal(loginBody.success, true);
  assert.ok(loginBody.data.token);
  assert.equal(loginBody.data.user.email, 'aarav.sharma@student.univ.edu');
  assert.equal(loginBody.data.user.passwordHash, undefined);
  assert.equal(loginBody.data.user.passwordSalt, undefined);

  const token = loginBody.data.token;

  // Authenticated /auth/me succeeds
  const meRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(meRes.status, 200);

  // Authenticated student dashboard and doubt-solver succeed
  const dashRes = await fetch(`${baseUrl}/student/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(dashRes.status, 200);

  const doubtRes = await fetch(`${baseUrl}/doubt-solver`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ question: 'Explain dynamic programming' }),
  });
  assert.equal(doubtRes.status, 200);

  // Student cannot access admin routes
  const adminForbidden = await fetch(`${baseUrl}/admin/overview`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(adminForbidden.status, 403);

  // Logout revokes token
  const logoutRes = await fetch(`${baseUrl}/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(logoutRes.status, 200);

  // Revoked token is rejected on subsequent calls
  const afterLogoutMe = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(afterLogoutMe.status, 401);

  const afterLogoutDash = await fetch(`${baseUrl}/student/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(afterLogoutDash.status, 401);
});

test('register isolates per-user workspace, supports profile/password update, and admin validates inputs', async () => {
  // Cannot self-register as admin
  const adminRegRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Fake Admin',
      email: 'fake@admin.univ.edu',
      password: 'Password123',
      role: 'admin',
    }),
  });
  assert.equal(adminRegRes.status, 400);

  // Register new student anywhere in the world
  const regRes = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Neha Verma',
      email: 'neha.verma@student.univ.edu',
      password: 'Password123',
      role: 'student',
      department: 'B.Tech CSE · Sem 3',
    }),
  });
  assert.equal(regRes.status, 201);
  const regBody = await regRes.json();
  const userToken = regBody.data.token;
  assert.ok(userToken);
  assert.equal(regBody.data.user.name, 'Neha Verma');

  // New user has isolated workspace (0 points initially, not Aarav's 2480)
  const userDashRes = await fetch(`${baseUrl}/student/dashboard`, {
    headers: { Authorization: `Bearer ${userToken}` },
  });
  assert.equal(userDashRes.status, 200);
  const userDashBody = await userDashRes.json();
  assert.equal(userDashBody.data.profile.name, 'Neha Verma');
  assert.equal(userDashBody.data.stats.points, 0);

  // Profile update and password change
  const patchMe = await fetch(`${baseUrl}/auth/me`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ department: 'B.Tech AI · Sem 4' }),
  });
  assert.equal(patchMe.status, 200);
  const patchMeBody = await patchMe.json();
  assert.equal(patchMeBody.data.user.department, 'B.Tech AI · Sem 4');

  const changePwd = await fetch(`${baseUrl}/auth/change-password`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${userToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ currentPassword: 'Password123', newPassword: 'NewPassword456' }),
  });
  assert.equal(changePwd.status, 200);

  // Login with new password works
  const reLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'neha.verma@student.univ.edu', password: 'NewPassword456' }),
  });
  assert.equal(reLogin.status, 200);

  // Admin login and input validation
  const adminLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'r.verma@admin.univ.edu', password: 'Admin@123' }),
  });
  assert.equal(adminLogin.status, 200);
  const adminBody = await adminLogin.json();

  const overviewRes = await fetch(`${baseUrl}/admin/overview`, {
    headers: { Authorization: `Bearer ${adminBody.data.token}` },
  });
  assert.equal(overviewRes.status, 200);

  // Invalid user status rejected with 400
  const invalidStatus = await fetch(`${baseUrl}/admin/users/1/status`, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${adminBody.data.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status: 'bogus_status' }),
  });
  assert.equal(invalidStatus.status, 400);
});
