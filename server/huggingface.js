/**
 * Hugging Face Inference API - free tier ($0.10/month credits).
 * Uses models like Mistral, Llama for text generation.
 * Get token: https://huggingface.co/settings/tokens
 */

const { getRecommendations } = require('./nlp');

const HF_MODEL = process.env.HF_MODEL || 'mistralai/Mistral-7B-Instruct-v0.2';
const HF_API_URL = `https://api-inference.huggingface.co/models/${HF_MODEL}`;

const { buildMenuAdvisorPrompt } = require('./prompts');

function trimMenu(menu) {
  return (menu?.items || []).slice(0, 80).map(({ item, price, section }) => ({
    item,
    price,
    section,
  }));
}

function buildPrompt(menu, history, message) {
  const menuJson = JSON.stringify({ items: trimMenu(menu) });
  const systemPrompt = buildMenuAdvisorPrompt(menuJson);
  let conv = systemPrompt + '\n\nConversation:\n';
  for (const h of history.slice(-6)) {
    conv += `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}\n`;
  }
  conv += `User: ${message}\nAssistant:`;
  return conv;
}

async function getHFRecommendation(message, menu, history = []) {
  const token = process.env.HF_TOKEN || process.env.HUGGINGFACE_TOKEN;
  if (!token) {
    console.warn('HF_TOKEN not set. Using interactive fallback.');
    return getRecommendations(message, menu, history);
  }

  const prompt = buildPrompt(menu, history, message);

  try {
    const response = await fetch(HF_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        inputs: prompt,
        parameters: {
          max_new_tokens: 100,
          temperature: 0.7,
          do_sample: true,
          return_full_text: false,
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 429 || response.status === 503) {
        console.warn('Hugging Face rate limit or loading, using interactive fallback');
      } else {
        console.error('Hugging Face API error:', response.status, errText);
      }
      return getRecommendations(message, menu, history);
    }

    const data = await response.json();
    let text = '';
    if (Array.isArray(data) && data[0]) {
      text = data[0].generated_text || '';
    } else if (data && typeof data === 'object') {
      text = data.generated_text || '';
    }
    text = String(text).trim();

    if (!text) {
      console.warn('Hugging Face returned empty response.');
      return getRecommendations(message, menu, history);
    }

    return text.split('\n')[0].trim();
  } catch (err) {
    console.error('Hugging Face API request failed:', err.message);
    return getRecommendations(message, menu, history);
  }
}

module.exports = { getHFRecommendation };
