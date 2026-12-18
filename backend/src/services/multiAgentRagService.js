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

function buildSearchQueries(question, history = []) {
  const clean = question.trim();
  const prevUser = [...history]
    .reverse()
    .find((m) => m?.role === 'user' && typeof m?.content === 'string' && m.content.trim() !== clean);

  const webQuery =
    clean.length < 28 && prevUser
      ? `${prevUser.content.trim()} ${clean}`.slice(0, 180)
      : clean.slice(0, 180);

  return {
    vectorQuery: webQuery,
    webQuery,
  };
}

/**
 * Agent 1: Planner Agent
 * Analyzes user intent, incorporates conversation context, and plans retrieval queries.
 */
async function runPlannerAgent({ question, history, resourceId, includeWeb }) {
  const startedAt = Date.now();
  const intent = classifyIntent(question);
  const { vectorQuery, webQuery } = buildSearchQueries(question, history);

  return {
    intent,
    vectorQuery,
    webQuery,
    trace: {
      agent: 'Planner Agent',
      status: 'completed',
      durationMs: Date.now() - startedAt,
      summary: `Classified as "${intent}"${resourceId ? ' · scoped to selected PDF' : ''}${includeWeb ? ' · web enabled' : ' · PDF/notes only'}`,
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
 * Searches live web references for additional verification and up-to-date context.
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

function buildFollowUpSuggestions(question, intent, sources, webSources) {
  const topicHint =
    sources[0]?.subject && sources[0].subject !== 'Uploaded PDF'
      ? sources[0].subject
      : sources[0]?.title || webSources[0]?.title || 'this topic';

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

function formatStructuredFallbackAnswer({ question, intent, sources, webSources, followUps }) {
  const hasPdf = sources.length > 0;
  const hasWeb = webSources.length > 0;

  if (!hasPdf && !hasWeb) {
    return [
      '## Direct Answer',
      `I could not find matching material for **"${question}"** in your uploaded PDFs, course notes, or live web references.`,
      '',
      '## What You Can Try Next',
      '- Upload the relevant **PDF or lecture notes** using the upload button below.',
      '- Enable **Web Search** if you want live reference lookup.',
      '- Rephrase your question with more specific keywords or technical terms.',
    ].join('\n');
  }

  const directLead = hasPdf
    ? `${sources[0].snippet} [1]`
    : `${webSources[0].snippet} [W1]`;

  const lines = [
    '## Direct Answer',
    directLead,
    '',
  ];

  if (intent === 'comparison' && (hasPdf || hasWeb)) {
    lines.push(
      '## Comparison Overview',
      '| Source Type | Reference | Key Point |',
      '| --- | --- | --- |',
      ...sources.map((s, i) => `| PDF / Notes [${i + 1}] | ${s.title} (p.${s.page}) | ${s.snippet.slice(0, 140).replace(/\|/g, '/')} |`),
      ...webSources.map((w, i) => `| Web [W${i + 1}] | ${w.title} | ${w.snippet.slice(0, 140).replace(/\|/g, '/')} |`),
      '',
    );
  }

  if (hasPdf) {
    lines.push('## From Your Uploaded PDF & Course Notes');
    sources.forEach((source, index) => {
      lines.push(`- **[${index + 1}] ${source.title} (Page / Section ${source.page}):** ${source.snippet}`);
    });
    lines.push('');
  }

  if (hasWeb) {
    lines.push('## Additional Web Context');
    webSources.forEach((item, index) => {
      lines.push(`- **[W${index + 1}] [${item.title}](${item.url}):** ${item.snippet}`);
    });
    lines.push('');
  }

  lines.push('## Key Takeaways');
  if (hasPdf) {
    lines.push(`- Primary grounded evidence comes from **${sources[0].title}** (Section/Page ${sources[0].page}).`);
  }
  if (hasWeb) {
    lines.push(`- Cross-referenced with **${webSources.length}** live web source(s) for broader context.`);
  }
  lines.push(`- Follow-up ideas: ${followUps.map((f) => `*${f}*`).join(' · ')}`);

  return lines.join('\n');
}

/**
 * Agent 4: Synthesizer & Verifier Agent
 * Generates a ChatGPT / Gemini-style structured Markdown answer grounded in PDF + Web context.
 */
async function runSynthesizerAgent({ question, history, plan, pdfResult, webResult }) {
  const startedAt = Date.now();
  const { sources } = pdfResult;
  const { webSources } = webResult;
  const followUps = buildFollowUpSuggestions(question, plan.intent, sources, webSources);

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

  const systemPrompt = [
    'You are CampusHub Multi-Agent Synthesizer, an expert academic tutor.',
    'Produce answers formatted clearly in clean Markdown just like ChatGPT or Gemini:',
    '- Start with `## Direct Answer` (2–3 crisp sentences).',
    '- Continue with `## Detailed Explanation` using clear subheadings, numbered steps, or bullet points with **bold key terms**.',
    '- Include a Markdown table when comparing concepts, or fenced code blocks (```lang) / worked examples when helpful.',
    '- End with `## Key Takeaways` (2–4 concise bullets).',
    '- Cite uploaded PDF/course-note facts inline as [1], [2], etc. and web facts as [W1], [W2], etc. Never fabricate citations.',
  ].join('\n');

  const userPrompt = [
    recentHistory ? `Recent Conversation:\n${recentHistory}\n` : '',
    `Question Intent: ${plan.intent}`,
    `Current Question: ${question}`,
    '',
    'Uploaded PDF / Course-Note Context:',
    pdfContext || 'None found.',
    '',
    'Web Research Context:',
    webContext || 'None retrieved.',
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
        ? 'Synthesized structured ChatGPT/Gemini-style answer via LLM + RAG citations'
        : llmFallbackReason
          ? `Used structured RAG Markdown synthesis (LLM unavailable: ${llmFallbackReason})`
          : 'Synthesized structured Markdown answer from retrieved PDF & Web evidence',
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
}) {
  const plan = await runPlannerAgent({ question, history, resourceId, includeWeb });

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
  });

  const confidence =
    pdfResult.confidence ||
    (webResult.webSources.length > 0 ? 64 : 0);

  return {
    query: question,
    intent: plan.intent,
    answer: synthesized.answer,
    followUps: synthesized.followUps,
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
