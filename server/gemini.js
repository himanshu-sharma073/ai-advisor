/**
 * Gemini API integration for AI-powered menu recommendations.
 * Uses REST API - no SDK required.
 * Supports conversation history for continuous interaction.
 */

const { getRecommendations } = require('./nlp');

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const { buildMenuAdvisorPrompt } = require('./prompts');

function trimMenu(menu) {
  return (menu?.items || []).slice(0, 150).map(({ item, price, section, tags }) => ({
    item,
    price,
    section,
    tags: (tags || []).slice(0, 5),
  }));
}

/**
 * Get menu recommendations from Gemini API.
 * @param {string} message - User's message
 * @param {object} menu - { sections, items }
 * @param {Array} history - [{ role: 'user'|'bot', text }]
 * @returns {Promise<string>} - Formatted reply
 */
async function getGeminiRecommendation(message, menu, history = []) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY not set. Using interactive fallback.');
    return getRecommendations(message, menu, history);
  }

  const menuJson = JSON.stringify({ items: trimMenu(menu) });
  const systemPrompt = buildMenuAdvisorPrompt(menuJson);

  const parts = [{ text: systemPrompt }];
  const recentHistory = history.slice(-8);

  for (const h of recentHistory) {
    const label = h.role === 'user' ? 'User' : 'Assistant';
    parts.push({ text: `\n\n${label}: ${h.text}` });
  }
  parts.push({ text: `\n\nUser: ${message}\n\nAssistant:` });

  try {
    const url = `${GEMINI_API_URL}?key=${apiKey}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          maxOutputTokens: 120,
          temperature: 0.7,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 429) {
        console.warn('Gemini quota exceeded, using interactive fallback');
      } else {
        console.error('Gemini API error:', response.status, errText);
      }
      return getRecommendations(message, menu, history);
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!text) {
      console.warn('Gemini returned empty response.');
      return getRecommendations(message, menu, history);
    }

    return text;
  } catch (err) {
    console.error('Gemini API request failed:', err.message);
    return getRecommendations(message, menu, history);
  }
}

module.exports = { getGeminiRecommendation };
