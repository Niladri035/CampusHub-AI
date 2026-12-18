import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-persistent-jwt-secret-key-for-campushub';
const { default: app, initializeBackend } = await import('../server.js');

let server;
let baseUrl;
let token;

function buildSamplePdfBuffer(textContent) {
  const escaped = textContent.replace(/[()\\]/g, '\\$&');
  const streamBody = `BT /F1 12 Tf 10 100 Td (${escaped}) Tj ET`;
  const objects = [
    '1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n',
    '2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n',
    '3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n',
    `4 0 obj<< /Length ${Buffer.byteLength(streamBody)} >>stream\n${streamBody}\nendstream\nendobj\n`,
    '5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n',
  ];

  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(body));
    body += obj;
  }
  const xrefPos = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    body += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(body, 'utf8');
}

test.before(async () => {
  await initializeBackend();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}/api`;
      resolve();
    });
  });

  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: 'aarav.sharma@student.univ.edu',
      password: 'Student@123',
    }),
  });
  const loginBody = await loginRes.json();
  token = loginBody.data.token;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('upload-pdf rejects unauthenticated and empty uploads cleanly', async () => {
  const unauthRes = await fetch(`${baseUrl}/doubt-solver/upload-pdf`, { method: 'POST' });
  assert.equal(unauthRes.status, 401);

  const missingFileRes = await fetch(`${baseUrl}/doubt-solver/upload-pdf`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(missingFileRes.status, 400);
});

test('user can upload a PDF, index chunks in vector RAG, and query specifically from that PDF', async () => {
  const pdfBuffer = buildSamplePdfBuffer(
    'Quantum Key Distribution BB84 protocol uses polarized photons to detect eavesdropping securely.',
  );

  const form = new FormData();
  form.append('file', new Blob([pdfBuffer], { type: 'application/pdf' }), 'quantum-notes.pdf');
  form.append('subject', 'Computer Networks');
  form.append('title', 'Quantum Networking Lecture');

  const uploadRes = await fetch(`${baseUrl}/doubt-solver/upload-pdf`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  assert.equal(uploadRes.status, 201);
  const uploadBody = await uploadRes.json();
  assert.equal(uploadBody.success, true);
  assert.equal(uploadBody.data.resource.type, 'PDF');
  assert.equal(uploadBody.data.resource.title, 'Quantum Networking Lecture');
  assert.ok(uploadBody.data.chunksIndexed >= 1);
  assert.ok(['pinecone', 'local-vector'].includes(uploadBody.data.vectorStore));

  const resourceId = uploadBody.data.resource.id;
  assert.equal(uploadBody.data.resource.hasPdfFile, true);

  const fileRes = await fetch(`${baseUrl}/student/resources/${resourceId}/file`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  assert.equal(fileRes.status, 200);
  assert.equal(fileRes.headers.get('content-type'), 'application/pdf');
  const downloadedBytes = Buffer.from(await fileRes.arrayBuffer());
  assert.equal(downloadedBytes.subarray(0, 5).toString('utf8'), '%PDF-');

  const askRes = await fetch(`${baseUrl}/doubt-solver`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      question: 'How does the BB84 protocol detect eavesdropping?',
      resourceId,
      includeWeb: true,
    }),
  });

  assert.equal(askRes.status, 200);
  const askBody = await askRes.json();
  assert.equal(askBody.success, true);
  assert.ok(askBody.data.sources.length >= 1);
  assert.ok(askBody.data.sources[0].snippet.includes('BB84'));
  assert.ok(askBody.data.answer.includes('BB84'));
  assert.ok(askBody.data.answer.includes('## Direct Answer'));
  assert.ok(askBody.data.answer.includes('## Key Takeaways'));
  assert.ok(Array.isArray(askBody.data.webSources));
  assert.ok(Array.isArray(askBody.data.followUps) && askBody.data.followUps.length >= 1);
  assert.equal(askBody.data.agentTrace.length, 4);
  assert.deepEqual(
    askBody.data.agentTrace.map((step) => step.agent),
    ['Planner Agent', 'PDF Vector Agent', 'Web Research Agent', 'Synthesizer & Verifier Agent'],
  );
  assert.ok(['pinecone', 'local-vector'].includes(askBody.data.vectorBackend));
});
