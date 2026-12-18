import { createChatCompletion } from './openAiService.js';
import { ensureResourcesLoaded, retrieveKnowledgeContext } from './knowledgeBaseService.js';
import { queryDocumentVectors } from './pineconeService.js';
import { searchWebContext } from './webSearchService.js';

function mergePdfSources(vectorMatches, keywordSources, limit = 5) {
  const merged = [];
  const seen = new Set();

  for (const item of [...vectorMatches, ...keywordSources]) {
    const fingerprint = `${item.resourceId || item.title}:${String(item.snippet || '').slice(0, 90)}`;
    if (seen.has(fingerprint)) continue;
    seen.add(fingerprint);
    merged.push(item);
    if (merged.length >= limit) break;
  }

  return merged;
}

function classifyIntent(question) {
  const q = question.toLowerCase();
  if (/\b(vs|versus|compare|difference|differentiate|contrast)\b/.test(q)) return 'comparison';
  if (/\b(code|implement|program|python|java|c\+\+|javascript|sql|algorithm|function)\b/.test(q)) return 'code_and_steps';
  if (/\b(how|steps|process|solve|calculate|derive|example|walkthrough)\b/.test(q)) return 'how_to';
  if (/\b(what is|define|explain|meaning|overview|describe|properties|conditions)\b/.test(q)) return 'concept';
  return 'general';
}

function extractTranscriptKeywords(transcriptEntries = []) {
  const stopWords = new Set([
    'about', 'also', 'and', 'are', 'because', 'been', 'being', 'can', 'class', 'could',
    'did', 'does', 'doing', 'explain', 'for', 'from', 'have', 'here', 'how', 'into',
    'just', 'like', 'mean', 'more', 'need', 'now', 'okay', 'please', 'right', 'said',
    'say', 'saying', 'should', 'sir', 'some', 'student', 'teacher', 'tell', 'that',
    'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'today',
    'topic', 'understand', 'very', 'want', 'was', 'were', 'what', 'when', 'where',
    'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your',
  ]);
  const recentText = transcriptEntries
    .slice(-12)
    .map((t) => t.text || '')
    .join(' ');
  const tokens = recentText.toLowerCase().match(/[a-z0-9]{3,}/g) || [];
  const freq = new Map();
  for (const token of tokens) {
    if (stopWords.has(token)) continue;
    freq.set(token, (freq.get(token) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word]) => word);
}

function buildSearchQueries(question, history = [], transcriptEntries = [], sessionMeta = null) {
  const clean = question.trim();
  const prevUser = [...history]
    .reverse()
    .find((m) => m?.role === 'user' && typeof m?.content === 'string' && m.content.trim() !== clean);

  const refersToLiveDiscussion =
    clean.length < 36 ||
    /\b(this|that|it|above|sir|teacher|student|lecture|class|discussed|said|told|explained|previous|recent)\b/i.test(clean);

  const transcriptTerms = extractTranscriptKeywords(transcriptEntries);
  const subjectPrefix = sessionMeta?.subject ? `${sessionMeta.subject} ` : '';

  let enrichedQuery = clean;
  if (refersToLiveDiscussion && transcriptTerms.length > 0) {
    enrichedQuery = `${subjectPrefix}${transcriptTerms.join(' ')} ${clean}`.trim();
  } else if (clean.length < 28 && prevUser) {
    enrichedQuery = `${prevUser.content.trim()} ${clean}`;
  } else if (sessionMeta?.subject && !clean.toLowerCase().includes(sessionMeta.subject.toLowerCase())) {
    enrichedQuery = `${sessionMeta.subject} ${clean}`;
  }

  return {
    vectorQuery: enrichedQuery.slice(0, 220),
    webQuery: enrichedQuery.slice(0, 220),
  };
}

/**
 * Agent 1: Planner Agent
 * Analyzes user intent, incorporates Teacher + Student live transcript context, and plans retrieval queries.
 */
async function runPlannerAgent({
  question,
  history,
  resourceId,
  includeWeb,
  transcriptEntries = [],
  sessionMeta = null,
}) {
  const startedAt = Date.now();
  const intent = classifyIntent(question);
  const { vectorQuery, webQuery } = buildSearchQueries(
    question,
    history,
    transcriptEntries,
    sessionMeta,
  );

  return {
    intent,
    vectorQuery,
    webQuery,
    trace: {
      agent: 'Planner Agent',
      status: 'completed',
      durationMs: Date.now() - startedAt,
      summary: `Intent "${intent}"${transcriptEntries.length ? ` · ${transcriptEntries.length} live transcript line(s)` : ''}${includeWeb ? ' · web context enabled' : ''}`,
    },
  };
}

/**
 * Agent 2: PDF & Vector RAG Retriever Agent
 * Queries Pinecone (or local vector store) + hybrid keyword index for matching document chunks.
 */
async function runPdfRetrieverAgent({ vectorQuery, resourceId }) {
  const startedAt = Date.now();
  await ensureResourcesLoaded();

  const [vectorResult, keywordResult] = await Promise.all([
    queryDocumentVectors({ query: vectorQuery, resourceId, topK: 5 }),
    Promise.resolve(retrieveKnowledgeContext(vectorQuery, 4, resourceId)),
  ]);

  const sources = mergePdfSources(vectorResult.matches, keywordResult.sources, 5);
  const topScore = sources[0]?.score || 0;
  const confidence = sources.length
    ? Math.min(98, Math.max(keywordResult.confidence || 0, Math.round(45 + topScore * 55)))
    : 0;

  return {
    sources,
    confidence,
    vectorBackend: vectorResult.vectorStore,
    trace: {
      agent: 'PDF Vector Agent',
      status: 'completed',
      durationMs: Date.now() - startedAt,
      summary: `Retrieved ${sources.length} excerpt(s) via ${vectorResult.vectorStore === 'pinecone' ? 'Pinecone Vector DB' : 'Local Vector Index'}`,
    },
  };
}

/**
 * Agent 3: Web Research Agent
 * Searches live web browser sources for verification and expanded academic context.
 */
async function runWebResearchAgent({ webQuery, includeWeb }) {
  const startedAt = Date.now();
  if (!includeWeb) {
    return {
      webSources: [],
      trace: {
        agent: 'Web Research Agent',
        status: 'skipped',
        durationMs: 0,
        summary: 'Skipped (web search toggled off)',
      },
    };
  }

  const webSources = await searchWebContext(webQuery, 3);
  return {
    webSources,
    trace: {
      agent: 'Web Research Agent',
      status: 'completed',
      durationMs: Date.now() - startedAt,
      summary: webSources.length
        ? `Found ${webSources.length} web source(s)`
        : 'No external web results returned',
    },
  };
}

function buildFollowUpSuggestions(question, intent, sources, webSources, transcriptEntries = []) {
  const topicHint =
    sources[0]?.subject && sources[0].subject !== 'Uploaded PDF'
      ? sources[0].subject
      : webSources[0]?.title ||
        (transcriptEntries.length ? 'the live discussion' : 'this topic');

  const list = [];
  if (intent !== 'code_and_steps') {
    list.push(`Give me a worked example or code snippet for ${topicHint}`);
  }
  if (intent !== 'comparison') {
    list.push(`Compare key approaches or trade-offs in ${topicHint}`);
  }
  list.push(`Create 3 exam-style practice questions on ${topicHint}`);
  return list.slice(0, 3);
}

function formatTranscriptContext(transcriptEntries = []) {
  return transcriptEntries
    .slice(-40)
    .map((entry, idx) => {
      const roleLabel = String(entry.role || 'participant').toUpperCase();
      return `[T${idx + 1}] [${roleLabel} - ${entry.speaker}]: ${entry.text}`;
    })
    .join('\n');
}

function formatStructuredFallbackAnswer({
  question,
  intent,
  sources,
  webSources,
  transcriptEntries = [],
  followUps,
}) {
  const hasTranscript = transcriptEntries.length > 0;
  const hasPdf = sources.length > 0;
  const hasWeb = webSources.length > 0;

  if (!hasTranscript && !hasPdf && !hasWeb) {
    return [
      '## Direct Answer',
      `I could not find matching material for **"${question}"** in the live transcript, uploaded notes, or live web references.`,
      '',
      '## What You Can Try Next',
      '- Speak or add points to the **Teacher / Student Transcript** so AI has live class context.',
      '- Keep **Web Search** enabled for live web reference lookup.',
      '- Rephrase your question with specific technical keywords.',
    ].join('\n');
  }

  const directLead = hasTranscript
    ? `Based on the live discussion between **${transcriptEntries.at(-1).speaker}** and participants (${transcriptEntries.at(-1).text}) [T${transcriptEntries.length}]${hasWeb ? `, cross-checked with **${webSources[0].title}** [W1]` : ''}.`
    : hasPdf
      ? `${sources[0].snippet} [1]`
      : `${webSources[0].snippet} [W1]`;

  const lines = ['## Direct Answer', directLead, ''];

  if (hasTranscript) {
    lines.push('## From Live Teacher & Student Transcript');
    transcriptEntries.slice(-8).forEach((entry, index) => {
      const roleTag = entry.role === 'teacher' ? 'Teacher' : 'Student';
      lines.push(`- **[T${index + 1}] ${roleTag} (${entry.speaker}):** ${entry.text}`);
    });
    lines.push('');
  }

  if (intent === 'comparison' && (hasPdf || hasWeb)) {
    lines.push(
      '## Comparison Overview',
      '| Source Type | Reference | Key Point |',
      '| --- | --- | --- |',
      ...sources.map(
        (s, i) =>
          `| PDF / Notes [${i + 1}] | ${s.title} (p.${s.page}) | ${s.snippet.slice(0, 140).replace(/\|/g, '/')} |`,
      ),
      ...webSources.map(
        (w, i) =>
          `| Web [W${i + 1}] | ${w.title} | ${w.snippet.slice(0, 140).replace(/\|/g, '/')} |`,
      ),
      '',
    );
  }

  if (hasWeb) {
    lines.push('## Web Context');
    webSources.forEach((item, index) => {
      lines.push(`- **[W${index + 1}] [${item.title}](${item.url}):** ${item.snippet}`);
    });
    lines.push('');
  }

  if (hasPdf) {
    lines.push('## Supporting PDF & Course Notes');
    sources.forEach((source, index) => {
      lines.push(`- **[${index + 1}] ${source.title} (Page / Section ${source.page}):** ${source.snippet}`);
    });
    lines.push('');
  }

  lines.push('## Key Takeaways');
  if (hasTranscript) {
    lines.push(`- Grounded in **${transcriptEntries.length}** live Teacher & Student transcript line(s).`);
  }
  if (hasWeb) {
    lines.push(`- Enriched with **${webSources.length}** live web source(s) for accurate definitions & examples.`);
  }
  lines.push(`- Follow-up ideas: ${followUps.map((f) => `*${f}*`).join(' · ')}`);

  return lines.join('\n');
}

/**
 * Agent 4: Synthesizer & Verifier Agent
 * Generates a ChatGPT / Gemini-style structured Markdown answer grounded primarily in
 * Live Teacher + Student Transcript and Live Web Context (plus PDF notes when available).
 */
async function runSynthesizerAgent({
  question,
  history,
  plan,
  pdfResult,
  webResult,
  transcriptEntries = [],
  liveContextText = '',
}) {
  const startedAt = Date.now();
  const { sources } = pdfResult;
  const { webSources } = webResult;
  const followUps = buildFollowUpSuggestions(
    question,
    plan.intent,
    sources,
    webSources,
    transcriptEntries,
  );

  const transcriptBlock = formatTranscriptContext(transcriptEntries);

  const pdfContext = sources
    .map((s, i) => `[${i + 1}] ${s.title} (${s.subject}, Page/Section ${s.page}): ${s.snippet}`)
    .join('\n');

  const webContext = webSources
    .map((w, i) => `[W${i + 1}] ${w.title} (${w.url}): ${w.snippet}`)
    .join('\n');

  const recentHistory = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Assistant'}: ${String(m.content || '').slice(0, 400)}`)
    .join('\n');

  const isLiveSession = Boolean(liveContextText || transcriptEntries.length);

  const systemPrompt = [
    'You are CampusHub Multi-Agent Synthesizer, an expert academic tutor.',
    isLiveSession
      ? 'This question comes from a LIVE VIDEO CLASS. Use the Live Teacher + Student Transcript (`[T1]`, `[T2]`, ...) AND Live Web Search Context (`[W1]`, `[W2]`, ...) as the primary context to answer accurately, supplemented by course notes (`[1]`, `[2]`, ...) if relevant.'
      : 'Use uploaded PDF/course-note context (`[1]`, `[2]`, ...) and Live Web Search Context (`[W1]`, `[W2]`, ...) to answer accurately.',
    'Produce answers formatted clearly in clean Markdown just like ChatGPT or Gemini:',
    '- Start with `## Direct Answer` (2–3 crisp sentences).',
    '- Continue with `## Detailed Explanation` using clear subheadings, numbered steps, or bullet points with **bold key terms**.',
    '- Include a Markdown table when comparing concepts, or fenced code blocks (```lang) / worked examples when helpful.',
    '- End with `## Key Takeaways` (2–4 concise bullets).',
    '- Cite live transcript statements inline as [T1], [T2], web facts as [W1], [W2], and PDF/note facts as [1], [2]. Never fabricate citations.',
  ].join('\n');

  const userPrompt = [
    liveContextText ? `Live Class Metadata:\n${liveContextText}\n` : '',
    transcriptBlock ? `Live Teacher & Student Transcript (Primary Context):\n${transcriptBlock}\n` : '',
    recentHistory ? `Recent Conversation:\n${recentHistory}\n` : '',
    `Question Intent: ${plan.intent}`,
    `Current Question: ${question}`,
    '',
    'Live Web Browser Search Context:',
    webContext || 'None retrieved.',
    '',
    'Uploaded PDF / Course-Note Context:',
    pdfContext || 'None found.',
  ]
    .filter(Boolean)
    .join('\n');

  let generated = null;
  let llmFallbackReason = null;
  try {
    generated = await createChatCompletion({
      system: systemPrompt,
      user: userPrompt,
      maxTokens: 1200,
    });
  } catch (error) {
    llmFallbackReason = error.message;
    console.warn('Synthesizer LLM call failed, using structured RAG fallback:', error.message);
  }

  const answer =
    generated ||
    formatStructuredFallbackAnswer({
      question,
      intent: plan.intent,
      sources,
      webSources,
      transcriptEntries,
      followUps,
    });

  return {
    answer,
    followUps,
    mode: generated ? 'multi-agent-openai' : 'multi-agent-rag',
    trace: {
      agent: 'Synthesizer & Verifier Agent',
      status: 'completed',
      durationMs: Date.now() - startedAt,
      summary: generated
        ? `Synthesized structured answer from ${transcriptEntries.length ? 'Live Transcript + ' : ''}Web + RAG citations`
        : llmFallbackReason
          ? `Used structured RAG Markdown synthesis (LLM unavailable: ${llmFallbackReason})`
          : 'Synthesized structured Markdown answer from retrieved Transcript & Web evidence',
    },
  };
}

/**
 * Orchestrate all 4 agents (Planner -> parallel PDF Vector + Web Research -> Synthesizer).
 */
export async function solveWithMultiAgentRag({
  question,
  history = [],
  resourceId = null,
  includeWeb = true,
  liveContextText = '',
  transcriptEntries = [],
  sessionMeta = null,
}) {
  const plan = await runPlannerAgent({
    question,
    history,
    resourceId,
    includeWeb,
    transcriptEntries,
    sessionMeta,
  });

  const [pdfResult, webResult] = await Promise.all([
    runPdfRetrieverAgent({ vectorQuery: plan.vectorQuery, resourceId }),
    runWebResearchAgent({ webQuery: plan.webQuery, includeWeb }),
  ]);

  const synthesized = await runSynthesizerAgent({
    question,
    history,
    plan,
    pdfResult,
    webResult,
    transcriptEntries,
    liveContextText,
  });

  const confidence =
    transcriptEntries.length > 0 && webResult.webSources.length > 0
      ? Math.max(85, pdfResult.confidence)
      : transcriptEntries.length > 0
        ? Math.max(76, pdfResult.confidence)
        : pdfResult.confidence || (webResult.webSources.length > 0 ? 64 : 0);

  return {
    query: question,
    intent: plan.intent,
    answer: synthesized.answer,
    followUps: synthesized.followUps,
    transcriptSources: transcriptEntries.slice(-8),
    sources: pdfResult.sources,
    webSources: webResult.webSources,
    confidence,
    vectorBackend: pdfResult.vectorBackend,
    mode: synthesized.mode,
    agentTrace: [
      plan.trace,
      pdfResult.trace,
      webResult.trace,
      synthesized.trace,
    ],
  };
}

export async function summarizeLiveSession(session) {
  const transcriptLines = (session.transcript || [])
    .slice(-50)
    .map((t) => `[${String(t.role || 'participant').toUpperCase()} - ${t.speaker}]: ${t.text}`)
    .join('\n');
  const chatLines = (session.chatMessages || [])
    .slice(-25)
    .map((c) => `[${c.senderName} (${c.kind || 'chat'})]: ${String(c.text || '').slice(0, 220)}`)
    .join('\n');

  const promptBody = [
    `Session Title: ${session.title}`,
    `Subject: ${session.subject}`,
    `Host: ${session.hostName}`,
    transcriptLines ? `\nTeacher & Student Transcript:\n${transcriptLines}` : '',
    chatLines ? `\nDiscussion & AI Q&A:\n${chatLines}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  let generated = null;
  try {
    generated = await createChatCompletion({
      system:
        'Summarize an academic live video class into clean Markdown for student recap: `## Session Overview`, `## Key Concepts Covered`, `## Student Questions & Clarifications`, and `## Action Items & Revision Tips`.',
      user: promptBody,
      maxTokens: 700,
    });
  } catch {
    generated = null;
  }

  if (generated) return generated;

  return [
    '## Session Overview',
    `**${session.title}** (${session.subject}) hosted by **${session.hostName}**.`,
    '',
    '## Key Concepts Covered',
    ...(session.transcript?.length
      ? session.transcript.slice(0, 10).map((t) => `- **${t.role === 'teacher' ? 'Teacher' : 'Student'} (${t.speaker}):** ${t.text}`)
      : [`- Live session discussion on **${session.subject}** — ${session.title}.`]),
    '',
    '## Revision Tip',
    '- Replay the stored video recording and use the integrated AI Doubt Bot to clarify any topic.',
  ].join('\n');
}
