/**
 * Ollama integration - run LLMs locally. No API key needed.
 * Install: https://ollama.com | Pull model: ollama pull llama3.2
 */

const { getRecommendations } = require('./nlp');

const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/$/, '');
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3.2';

const { buildMenuAdvisorPrompt } = require('./prompts');

function trimMenu(menu) {
  return (menu?.items || []).slice(0, 120).map(({ item, price, section, tags }) => ({
    item,
    price,
    section,
    tags: (tags || []).slice(0, 5),
  }));
}

async function getOllamaRecommendation(message, menu, history = []) {
  const menuJson = JSON.stringify({ items: trimMenu(menu) });
  const systemPrompt = buildMenuAdvisorPrompt(menuJson);
  const recentHistory = history.slice(-8);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory.map((h) => ({
      role: h.role === 'user' ? 'user' : 'assistant',
      content: h.text,
    })),
    { role: 'user', content: message },
  ];

  try {
    const response = await fetch(`${OLLAMA_URL}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages,
        max_tokens: 120,
        temperature: 0.7,
        stream: false,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 404) {
        console.warn(`Ollama: Model "${OLLAMA_MODEL}" not found. Run: ollama pull ${OLLAMA_MODEL}`);
      } else if (response.status === 503) {
        console.warn('Ollama not running. Start with: ollama serve (or launch Ollama app)');
      } else {
        console.error('Ollama API error:', response.status, errText);
      }
      return getRecommendations(message, menu, history);
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content?.trim();

    if (!text) {
      console.warn('Ollama returned empty response.');
      return getRecommendations(message, menu, history);
    }

    return text;
  } catch (err) {
    console.error('Ollama request failed:', err.message);
    if (err.cause?.code === 'ECONNREFUSED') {
      console.warn('Ollama not running. Install from https://ollama.com and run: ollama pull llama3.2');
    }
    return getRecommendations(message, menu, history);
  }
}

module.exports = { getOllamaRecommendation };
