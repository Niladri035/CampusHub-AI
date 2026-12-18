import { config } from '../config/index.js';

async function callOpenAI({ system, user, json, maxTokens }) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.openaiApiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      model: config.openaiModel,
      temperature: 0.3,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI request failed with status ${response.status}.`);
  }

  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('OpenAI returned an empty response.');
  }
  return content.trim();
}

async function callGemini({ system, user, json, maxTokens }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel,
  )}:generateContent?key=${encodeURIComponent(config.googleApiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.3,
        maxOutputTokens: maxTokens,
        ...(json ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini request failed with status ${response.status}.`);
  }

  const result = await response.json();
  const parts = result.candidates?.[0]?.content?.parts || [];
  const content = parts.map((p) => p.text || '').join('').trim();
  if (!content) {
    throw new Error('Gemini returned an empty response.');
  }
  return content;
}

async function callCohere({ system, user, json, maxTokens }) {
  const response = await fetch('https://api.cohere.com/v2/chat', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.cohereApiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      model: config.cohereModel,
      temperature: 0.3,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Cohere request failed with status ${response.status}.`);
  }

  const result = await response.json();
  const parts = result.message?.content || [];
  const content = parts.map((p) => p.text || '').join('').trim();
  if (!content) {
    throw new Error('Cohere returned an empty response.');
  }
  return content;
}

async function callMistral({ system, user, json, maxTokens }) {
  const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.mistralApiKey}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      model: config.mistralModel,
      temperature: 0.3,
      max_tokens: maxTokens,
      ...(json ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Mistral request failed with status ${response.status}.`);
  }

  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Mistral returned an empty response.');
  }
  return content.trim();
}

export function isLlmConfigured() {
  return Boolean(
    config.googleApiKey ||
    config.openaiApiKey ||
    config.cohereApiKey ||
    config.mistralApiKey,
  );
}

/**
 * Generate a completion using the first working configured LLM provider
 * (OpenAI, Gemini, Cohere, or Mistral). Returns null if no provider is configured.
 */
export async function createChatCompletion({ system, user, json = false, maxTokens = 900 }) {
  const providers = [];
  if (config.openaiApiKey) providers.push({ name: 'openai', fn: callOpenAI });
  if (config.googleApiKey) providers.push({ name: 'gemini', fn: callGemini });
  if (config.cohereApiKey) providers.push({ name: 'cohere', fn: callCohere });
  if (config.mistralApiKey) providers.push({ name: 'mistral', fn: callMistral });

  if (providers.length === 0) return null;

  let lastError = null;
  for (const provider of providers) {
    try {
      return await provider.fn({ system, user, json, maxTokens });
    } catch (error) {
      lastError = error;
      console.warn(`LLM provider ${provider.name} failed (${error.message}); trying next provider.`);
    }
  }

  throw lastError;
}

/**
 * Transcribe a short spoken audio clip using Gemini multimodal audio understanding.
 * Returns empty string if audio has no intelligible speech or Gemini is not configured.
 */
export async function transcribeAudioWithGemini({ buffer, mimeType = 'audio/webm' }) {
  if (!config.googleApiKey || !buffer || buffer.length < 512) return '';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel,
  )}:generateContent?key=${encodeURIComponent(config.googleApiKey)}`;

  const base64Audio = buffer.toString('base64');
  const cleanMime = String(mimeType || 'audio/webm').split(';')[0].trim();

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: 'Transcribe the spoken words accurately in plain text. If there is only silence, background noise, or no clear speech, reply with an empty string.',
            },
            {
              inlineData: {
                mimeType: cleanMime,
                data: base64Audio,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 250,
      },
    }),
  });

  if (!response.ok) {
    return '';
  }

  const result = await response.json();
  const text = (result.candidates?.[0]?.content?.parts || [])
    .map((p) => p.text || '')
    .join('')
    .trim();

  if (!text || /^(silence|no speech|inaudible|\[silence\]|none|\.+)$/i.test(text)) {
    return '';
  }
  return text;
}

/**
 * Extract readable text / OCR from a scanned or image-based PDF using Gemini multimodal understanding.
 * Returns plain text (with optional --- PAGE N --- markers) or empty string when unavailable/blank.
 */
export async function extractTextFromPdfWithGemini(buffer) {
  if (!config.googleApiKey || !buffer || buffer.length < 256) return '';

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel,
  )}:generateContent?key=${encodeURIComponent(config.googleApiKey)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: [
                  'Extract and transcribe all readable text, headings, bullet points, equations, and important table/diagram labels from this PDF document.',
                  'Separate pages with a line containing "--- PAGE <number> ---" when multiple pages exist.',
                  'Do not add commentary or invent content. If the document is completely blank or unreadable, reply with an empty string.',
                ].join(' '),
              },
              {
                inlineData: {
                  mimeType: 'application/pdf',
                  data: buffer.toString('base64'),
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
        },
      }),
    });

    if (!response.ok) {
      return '';
    }

    const result = await response.json();
    const text = (result.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || '')
      .join('')
      .trim();

    if (!text || /^(blank|empty|no readable text|none|\.+)$/i.test(text)) {
      return '';
    }
    return text;
  } catch {
    return '';
  }
}
