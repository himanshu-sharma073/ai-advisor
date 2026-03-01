/**
 * Groq API integration - FREE tier, no credit card required.
 * Uses compact prompts to minimize tokens, avoid rate limits, and reduce cost.
 * Get key: https://console.groq.com
 */

const { getRecommendations } = require('./nlp');

const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.1-8b-instant';
const MAX_MENU_ITEMS = parseInt(process.env.GROQ_MAX_MENU_ITEMS || '50', 10);
const MAX_HISTORY = parseInt(process.env.GROQ_MAX_HISTORY || '4', 10);
const MAX_TOKENS = parseInt(process.env.GROQ_MAX_TOKENS || '80', 10);

const { buildCompactMenuAdvisorPrompt } = require('./prompts');

/** Compact format: "item $price tags" per line - minimal tokens. */
function toCompactMenuText(menu) {
  const items = (menu?.items || []).slice(0, MAX_MENU_ITEMS);
  return items
    .map((i) => {
      const p = (i.price || '').toString().replace(/\|.*/, '').trim();
      const t = (i.tags || []).slice(0, 3).join(' ');
      return `${i.item} $${p} ${t}`.trim();
    })
    .join('\n');
}

async function getGroqRecommendation(message, menu, history = []) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    console.warn('GROQ_API_KEY not set. Using interactive fallback.');
    return getRecommendations(message, menu, history);
  }

  const menuText = toCompactMenuText(menu);
  const systemPrompt = buildCompactMenuAdvisorPrompt(menuText);
  const recentHistory = history.slice(-MAX_HISTORY);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory.map((h) => ({
      role: h.role === 'user' ? 'user' : 'assistant',
      content: h.text,
    })),
    { role: 'user', content: message },
  ];

  try {
    const response = await fetch(GROQ_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: GROQ_MODEL,
        messages,
        max_tokens: MAX_TOKENS,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 429) {
        console.warn('Groq rate limit exceeded, using interactive fallback');
      } else {
        console.error('Groq API error:', response.status, errText);
      }
      return getRecommendations(message, menu, history);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim();

    if (!text) {
      console.warn('Groq returned empty response.');
      return getRecommendations(message, menu, history);
    }

    return text;
  } catch (err) {
    console.error('Groq API request failed:', err.message);
    return getRecommendations(message, menu, history);
  }
}

module.exports = { getGroqRecommendation };
