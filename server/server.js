/**
 * Express server for restaurant voice bot.
 * Serves /chat endpoint and widget.js
 * Menu fetched from Frisco Basecamp APIs.
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getAIRecommendation, getProvider } = require('./ai');
const { getMenu } = require('./menuLoader');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'widget')));

/**
 * POST /chat
 * Body: { message: string, history?: [{ role: 'user'|'bot', text: string }] }
 * Response: { reply: string }
 */
app.post('/chat', async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== 'string') {
      return res.status(400).json({
        reply: "I didn't catch that. Could you tell me what you're in the mood for?",
      });
    }

    const menu = await getMenu();
    const validHistory = Array.isArray(history)
      ? history.filter((h) => h && typeof h.role === 'string' && typeof h.text === 'string').slice(-20)
      : [];

    const reply = await getAIRecommendation(message.trim(), menu, validHistory);

    res.json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({
      reply: "Sorry, I'm having trouble. Please try again.",
    });
  }
});

app.listen(PORT, async () => {
  console.log(`Restaurant voice bot server running on http://localhost:${PORT}`);
  const provider = getProvider();
  console.log(`Mode: ${provider || 'interactive fallback'}`);
  try {
    await getMenu();
    console.log('Menu loaded from Frisco Basecamp APIs');
  } catch (e) {
    console.warn('Initial menu load failed:', e.message);
  }
});
