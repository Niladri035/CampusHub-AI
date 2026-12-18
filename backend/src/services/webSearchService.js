import { config } from '../config/index.js';

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function searchWithTavily(query, limit) {
  if (!config.tavilyApiKey) return [];
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(7000),
    body: JSON.stringify({
      api_key: config.tavilyApiKey,
      query,
      search_depth: 'basic',
      max_results: limit,
    }),
  });
  if (!response.ok) return [];
  const data = await response.json();
  return (data.results || []).slice(0, limit).map((item, idx) => ({
    id: `web-tavily-${idx}`,
    title: item.title || 'Web result',
    url: item.url,
    snippet: String(item.content || '').slice(0, 420),
    provider: 'tavily',
  }));
}

async function searchWikipedia(query, limit) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query,
  )}&srlimit=${limit}&format=json&utf8=1`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'CampusHubAI/1.0 (student-rag-assistant)' },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) return [];
  const data = await response.json();
  const hits = data?.query?.search || [];
  return hits.slice(0, limit).map((item, idx) => ({
    id: `web-wiki-${idx}`,
    title: item.title,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
    snippet: stripHtml(item.snippet),
    provider: 'wikipedia',
  }));
}

async function searchDuckDuckGo(query, limit) {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
  const response = await fetch(url, {
    headers: { 'User-Agent': 'CampusHubAI/1.0' },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) return [];
  const data = await response.json();
  const results = [];

  if (data.AbstractText && data.AbstractURL) {
    results.push({
      id: 'web-ddg-abstract',
      title: data.Heading || 'Reference Summary',
      url: data.AbstractURL,
      snippet: data.AbstractText.slice(0, 420),
      provider: 'duckduckgo',
    });
  }

  for (const topic of data.RelatedTopics || []) {
    if (results.length >= limit) break;
    if (topic.Text && topic.FirstURL) {
      results.push({
        id: `web-ddg-${results.length}`,
        title: topic.Text.split(' - ')[0].slice(0, 80),
        url: topic.FirstURL,
        snippet: topic.Text.slice(0, 420),
        provider: 'duckduckgo',
      });
    }
  }

  return results.slice(0, limit);
}

/**
 * Search the live web for supporting academic/reference context.
 * Uses Tavily when TAVILY_API_KEY is configured, otherwise Wikipedia + DuckDuckGo Instant Answers.
 */
export async function searchWebContext(query, limit = 3) {
  try {
    if (config.tavilyApiKey) {
      const tavilyResults = await searchWithTavily(query, limit);
      if (tavilyResults.length > 0) return tavilyResults;
    }

    const [wikiResults, ddgResults] = await Promise.all([
      searchWikipedia(query, limit).catch(() => []),
      searchDuckDuckGo(query, limit).catch(() => []),
    ]);

    const combined = [];
    const seenUrls = new Set();
    for (const item of [...ddgResults, ...wikiResults]) {
      if (!item.url || !item.snippet || seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      combined.push(item);
      if (combined.length >= limit) break;
    }
    return combined;
  } catch {
    return [];
  }
}
