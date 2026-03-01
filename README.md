# Frisco Basecamp Restaurant & Bar - AI Menu Advisor Widget

A production-ready conversational voice bot widget for **Frisco Basecamp Restaurant & Bar** (Himalayan & Nepali cuisine). Embed with a single script tag. Supports voice input (Web Speech API), text input, and responds with both text and spoken output. **Continuous interaction mode**: sends conversation history for context-aware replies and auto-listens after bot speaks. Menu is fetched from Frisco Basecamp APIs (food + drinks). Uses interactive fallback by default when no AI key is set, or when AI is unreachable.

## Features

- **Floating widget** - Circular mic button (bottom-right), opens chat panel on click
- **Voice input** - Speech-to-text via Web Speech API (Chrome, Edge, Safari)
- **Text input** - Type queries when voice is unavailable
- **Voice output** - Bot replies are spoken via browser speechSynthesis; voice selector in header to choose from available voices
- **Interactive fallback** - When AI is unreachable: dynamic menu suggestions, varied phrasing, complete-order flow (appetizer → main → drink)
- **Optional Gemini API** - Toggle AI-powered recommendations via env var
- **White-label** - Configurable API URL, primary color, restaurant name
- **Full screen mode** - Toggle or start in full screen via config
- **Live menu** - Fetches food from `data.friscobasecamp.com`, drinks from `?type=drinks`

## Quick Start

```bash
npm install
npm run build
npm start
```

Open http://localhost:3000 for the demo page.

## Embedding

Add to any website:

```html
<script>
  window.RestaurantBotConfig = {
    apiUrl: "https://your-api-domain.com",
    primaryColor: "#ff5722",
    restaurantName: "Your Restaurant",
    continuousVoice: true,  // auto-listen after bot speaks (default: true)
    fullScreen: false,     // start in full screen (default: false); user can always toggle via header button
    defaultVoice: "..."    // optional: voice name or URI for TTS (e.g. "Google US English"); user can change via voice button
  };
</script>
<script src="https://your-domain.com/widget.js"></script>
```

Config is optional. Defaults: `apiUrl: "http://localhost:3000"`, `primaryColor: "#ff5722"`, `restaurantName: "Frisco Basecamp Restaurant & Bar"`, `continuousVoice: true`, `fullScreen: false`. A full screen toggle button appears in the chat header to expand/contract at any time.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `AI_PROVIDER` | `groq`, `gemini`, `huggingface`, `ollama`, or empty for interactive fallback | - |
| `GROQ_API_KEY` | Groq API key (free at [console.groq.com](https://console.groq.com)) | - |
| `GEMINI_API_KEY` | Gemini API key | - |
| `HF_TOKEN` | Hugging Face token | - |
| `OLLAMA_URL` | Ollama API URL (local) | http://localhost:11434 |
| `OLLAMA_MODEL` | Ollama model name | llama3.2 |

### Free AI Options

**Ollama (local)** – Run LLMs locally, no API key, fully private:

1. Install [Ollama](https://ollama.com) (Windows, Mac, Linux)
2. Pull a model: `ollama pull llama3.2`
3. Start the server: `AI_PROVIDER=ollama npm start`

**Groq** – Free tier, no credit card, fast Llama models. Uses compact prompts to minimize tokens and avoid rate limits:

```bash
AI_PROVIDER=groq GROQ_API_KEY=your-key npm start
```

Optional: `GROQ_MAX_MENU_ITEMS=50`, `GROQ_MAX_HISTORY=4`, `GROQ_MAX_TOKENS=80` to tune prompt size.

Get a key at [console.groq.com](https://console.groq.com).

**Hugging Face** – ~$0.10/month free credits:

```bash
AI_PROVIDER=huggingface HF_TOKEN=your-token npm start
```

Get a token at [huggingface.co/settings/tokens](https://huggingface.co/settings/tokens).

**Gemini** – Free tier has rate limits:

```bash
AI_PROVIDER=gemini GEMINI_API_KEY=your-key npm start
```

## Project Structure

```
restaurant-voice-widget/
├── widget/
│   ├── widget.js      # Built embeddable (single file)
│   ├── widget.css     # Source CSS (inlined by build)
│   ├── widget.src.js  # Source JS
│   └── index.html     # Demo page
├── server/
│   ├── server.js      # Express app, /chat endpoint
│   ├── nlp.js         # Interactive fallback when AI unavailable
│   ├── ollama.js      # Ollama (local) integration
│   ├── menuLoader.js  # Fetches menu from Frisco Basecamp APIs
│   └── gemini.js      # Gemini REST integration
├── build.js           # Inlines CSS into widget.js
├── package.json
└── README.md
```

## Menu Sources

Menu data is fetched from Frisco Basecamp APIs (cached 5 min):

- **Food:** `https://data.friscobasecamp.com/.netlify/functions/data`
- **Drinks:** `https://data.friscobasecamp.com/.netlify/functions/data?type=drinks`

## API

### POST /chat

**Request:**
```json
{
  "message": "I want something spicy",
  "history": [
    { "role": "bot", "text": "Hi! What are you in the mood for?" },
    { "role": "user", "text": "Something for dinner" }
  ]
}
```

**Response:**
```json
{ "reply": "You might like our Buffalo Red Hot Wings, Chicken Tikka Pasta, or Spicy Margarita." }
```

## Menu and fallback

Menu is loaded from external APIs. When AI is unavailable, the **interactive fallback** uses the live menu to suggest items dynamically: filters by diet (veg/non-veg), spice level, budget, and course (appetizer/main/drink/dessert). Responses are randomized so they never feel static. It guides users through a complete order flow (appetizer → main → drink).

## Development

1. Edit `widget/widget.src.js` and `widget/widget.css`
2. Run `npm run build` to regenerate `widget.js`
3. Run `npm start` and test at http://localhost:3000

## CORS

The server enables CORS for all origins. For production, consider restricting `Access-Control-Allow-Origin` to your domain.

## Browser Support

- **Speech Recognition:** Chrome, Edge, Safari (limited). Firefox: not supported.
- **Speech Synthesis:** All modern browsers.
- If voice is unsupported, the mic button is hidden and text input works.
