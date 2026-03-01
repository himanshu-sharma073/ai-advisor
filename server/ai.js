/**
 * AI provider router - selects Groq, Gemini, Hugging Face, or Ollama based on env.
 * Priority: AI_PROVIDER env > USE_GEMINI (legacy) > interactive fallback
 */

const { getRecommendations } = require('./nlp');
const { getGroqRecommendation } = require('./groq');
const { getGeminiRecommendation } = require('./gemini');
const { getHFRecommendation } = require('./huggingface');
const { getOllamaRecommendation } = require('./ollama');

function getProvider() {
  const provider = (process.env.AI_PROVIDER || '').toLowerCase();
  if (provider === 'groq' && process.env.GROQ_API_KEY) return 'groq';
  if (provider === 'huggingface' && (process.env.HF_TOKEN || process.env.HUGGINGFACE_TOKEN)) return 'huggingface';
  if (provider === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (provider === 'ollama') return 'ollama';
  if (process.env.USE_GEMINI === 'true' && process.env.GEMINI_API_KEY) return 'gemini';
  return null;
}

async function getAIRecommendation(message, menu, history = []) {
  const provider = getProvider();
  if (provider === 'groq') return getGroqRecommendation(message, menu, history);
  if (provider === 'gemini') return getGeminiRecommendation(message, menu, history);
  if (provider === 'huggingface') return getHFRecommendation(message, menu, history);
  if (provider === 'ollama') return getOllamaRecommendation(message, menu, history);
  return getRecommendations(message, menu, history);
}

module.exports = { getAIRecommendation, getProvider };
