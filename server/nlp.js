/**
 * Interactive fallback when AI is unreachable.
 * Dynamic, conversational, helps complete orders (appetizer → main → drink).
 * Randomized suggestions and varied phrasing so it never feels static.
 */

// Section → course type for order flow (matches Frisco Basecamp menu)
const APPETIZER_SECTIONS = ['WINGS', 'MOMO', 'APPETIZERS', 'SOUPS', 'SPECIALS', 'SEETAN'];
const MAIN_SECTIONS = ['PASTA', 'BIRYANI', 'CURRY', 'THALI', 'KHAJA', 'THUKPA', 'NOODLES', 'CHOWMEIN', 'TANDOORI', 'FRIED RICE', 'BREADS', "KID'S", 'SIDES', 'RIGATONI'];
const DRINK_SECTIONS = ['BEVERAGE', 'COCKTAIL', 'MOCKTAIL', 'BEER', 'WINE', 'MARGARITA', 'HI TEAS', 'SELTZER', 'SOJU', 'LIQUOR', 'BOURBON', 'SCOTCH', 'COGNAC', 'VODKA', 'GIN', 'RUM', 'WHISKY', 'TEQUILLA', 'DRAFT', 'BASECAMP', 'COMMUNITY'];
const DESSERT_SECTIONS = ['DESSERT'];

function getCourse(section) {
  if (!section) return null;
  const s = String(section).toUpperCase();
  if (APPETIZER_SECTIONS.some((a) => s.includes(a))) return 'appetizer';
  if (MAIN_SECTIONS.some((m) => s.includes(m))) return 'main';
  if (DRINK_SECTIONS.some((d) => s.includes(d))) return 'drink';
  if (DESSERT_SECTIONS.some((d) => s.includes(d))) return 'dessert';
  return null;
}

// Shuffle array (Fisher–Yates), optionally with seed for variety
function shuffle(arr, seed) {
  const a = [...arr];
  let i = a.length;
  const rng = seed != null ? seededRandom(seed) : Math.random;
  while (i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function seededRandom(seed) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

function pick(arr, n = 1, seed) {
  const shuffled = shuffle(arr, seed);
  return shuffled.slice(0, n);
}

/**
 * Infer conversation stage from history (what have they discussed?).
 */
function inferStage(history) {
  const recent = (history || []).slice(-6).map((h) => h.text.toLowerCase()).join(' ');
  const mentioned = { appetizer: false, main: false, drink: false, dessert: false };

  const appetizerWords = ['wings', 'momo', 'dumpling', 'appetizer', 'soup', 'starter'];
  const mainWords = ['curry', 'biryani', 'pasta', 'thali', 'noodle', 'main', 'entree'];
  const drinkWords = ['drink', 'beer', 'wine', 'cocktail', 'lassi', 'chai', 'beverage'];
  const dessertWords = ['dessert', 'sweet', 'gulab', 'jamun'];

  for (const w of appetizerWords) if (recent.includes(w)) mentioned.appetizer = true;
  for (const w of mainWords) if (recent.includes(w)) mentioned.main = true;
  for (const w of drinkWords) if (recent.includes(w)) mentioned.drink = true;
  for (const w of dessertWords) if (recent.includes(w)) mentioned.dessert = true;

  return mentioned;
}

/**
 * Extract intent from message.
 */
function extractIntent(text, contextText = '') {
  const combined = `${contextText} ${text}`.toLowerCase();
  const words = combined.split(/\s+/).map((w) => w.replace(/[^a-z0-9-]/g, ''));
  const intent = {
    diet: null, // 'veg' | 'non-veg'
    spicy: null, // true | false
    budget: false,
    course: null, // 'appetizer' | 'main' | 'drink' | 'dessert'
    keywords: new Set(),
  };

  for (const w of words) {
    if (['veg', 'vegetarian', 'vegan', 'veggie'].includes(w)) intent.diet = 'veg';
    if (['non-veg', 'nonveg', 'chicken', 'meat', 'mutton'].includes(w)) intent.diet = 'non-veg';
    if (['spicy', 'hot'].includes(w)) intent.spicy = true;
    if (['mild', 'non-spicy', 'not spicy'].includes(w)) intent.spicy = false;
    if (['cheap', 'budget', 'affordable'].includes(w)) intent.budget = true;
    // Prioritize specific course requests: drink/dessert/appetizer before main (main is default)
    if (['drink', 'drinks', 'beer', 'wine', 'cocktail', 'beverage', 'lassi', 'chai', 'thirsty'].some((k) => combined.includes(k))) intent.course = intent.course || 'drink';
    if (['dessert', 'desserts', 'sweet'].some((k) => combined.includes(k))) intent.course = intent.course || 'dessert';
    if (['appetizer', 'appetizers', 'starter', 'starters', 'wings', 'momo', 'momos', 'soup'].some((k) => combined.includes(k))) intent.course = intent.course || 'appetizer';
    if (['main', 'mains', 'entree', 'entrees', 'curry', 'curries', 'biryani', 'pasta', 'thali', 'noodle', 'noodles'].some((k) => combined.includes(k))) intent.course = intent.course || 'main';
    if (['popular', 'recommend', 'suggest', 'best', 'good', 'favorite', 'hit'].some((k) => combined.includes(k))) intent.keywords.add('popular');
  }
  if (combined.includes('non veg') || combined.includes('non-veg')) intent.diet = 'non-veg';
  if (combined.includes('vegetarian') || combined.includes('veg only')) intent.diet = 'veg';
  if (['summarize', 'summary', 'order so far', 'my order', 'recap', 'what have i', 'what did i', 'what i picked', 'what i chose'].some((k) => combined.includes(k))) {
    intent.keywords.add('summary');
  }

  return intent;
}

/**
 * Score and filter menu items by intent.
 */
function filterItems(items, intent, targetCourse) {
  return items.filter((it) => {
    const course = getCourse(it.section);
    if (targetCourse && course !== targetCourse) return false;
    if (intent.diet === 'veg') {
      const tags = (it.tags || []).map((t) => t.toLowerCase());
      if (tags.some((t) => t.includes('non-veg') || t === 'chicken' || t === 'meat')) return false;
    }
    if (intent.diet === 'non-veg') {
      const tags = (it.tags || []).map((t) => t.toLowerCase());
      if (tags.every((t) => t.includes('veg') && !t.includes('non'))) return false;
    }
    if (intent.spicy === true) {
      const tags = (it.tags || []).map((t) => t.toLowerCase());
      if (!tags.some((t) => t.includes('spicy') || t.includes('hot'))) return false;
    }
    if (intent.spicy === false) {
      const tags = (it.tags || []).map((t) => t.toLowerCase());
      if (tags.some((t) => t.includes('spicy') || t.includes('hot'))) return false;
    }
    if (intent.budget) {
      const p = parseFloat(String(it.price || '0').replace(/[^0-9.]/g, ''));
      if (p > 12) return false;
    }
    return true;
  });
}

/**
 * Suggest next course based on what they've discussed.
 */
function suggestNextCourse(mentioned) {
  if (!mentioned.main) return 'main';
  if (!mentioned.drink) return 'drink';
  if (!mentioned.appetizer) return 'appetizer';
  if (!mentioned.dessert) return 'dessert';
  return null;
}

// Varied response templates
const LEAD_INS = [
  "How about",
  "You might love",
  "Consider",
  "I'd go for",
  "Can't go wrong with",
  "Try",
  "We've got",
  "Check out",
];

const SINGLE_TEMPLATES = [
  "{lead} {item}{price}. Sound good?",
  "{lead} {item}{price} — it's a hit. Want something else too?",
  "{lead} {item}{price}. Want to add a drink or dessert?",
  "{lead} {item}{price}. Which way are you leaning?",
];

const PAIR_TEMPLATES = [
  "{item1}{p1} or {item2}{p2} — both great. Which sounds better?",
  "You'd enjoy {item1}{p1} or {item2}{p2}. Want to add something else?",
  "{item1}{p1} and {item2}{p2} are top picks. Leaning one way?",
  "Try {item1}{p1} or {item2}{p2}. I can suggest a pairing too.",
];

const TRIPLE_TEMPLATES = [
  "How about {item1}{p1}, {item2}{p2}, or {item3}{p3}? All solid choices.",
  "Consider {item1}{p1}, {item2}{p2}, or {item3}{p3}. Want details on any?",
];

const NEXT_COURSE_PROMPTS = {
  main: ["For your main, thinking curry, biryani, or pasta?", "What about a main — curry, biryani, or something else?", "Ready for a main? We've got curries, biryani, and pasta."],
  drink: ["Want a drink to go with that? Cocktails, beer, wine — we've got it.", "How about a drink? Lassi, chai, or something stronger?", "Thirsty? We've got drinks from lassi to cocktails."],
  dessert: ["Care for dessert? Our Gulab Jamun is a favorite.", "Want to end with something sweet?"],
  appetizer: ["How about starting with wings, momos, or soup?"],
};

const GREETING_RESPONSES = [
  "What are you in the mood for? Spicy, mild, veg or not — I can help narrow it down.",
  "Tell me what sounds good — something light, hearty, spicy? Or I can suggest popular picks.",
  "I'm here to help you decide! Thinking appetizers, a main, or drinks? Or want my top picks?",
];

const VAGUE_RESPONSES = [
  "Spicy or mild? Veg or not? I'll match you with something great.",
  "What's the vibe — light bite, full meal, or a drink? I've got options.",
  "Narrow it down: appetizer to start, main course, or something to drink?",
];

const POPULAR_PROMPTS = [
  "Our popular picks right now — ",
  "Customers love ",
  "Can't go wrong with ",
];

function formatPrice(p) {
  if (!p) return '';
  const s = String(p).replace(/\|.*/, '').trim();
  if (!s) return '';
  const match = s.match(/\d+\.?\d*/);
  return match ? ` ($${match[0]})` : '';
}

function pickTemplate(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Extract menu items mentioned in conversation (from bot suggestions).
 */
function extractMentionedItems(history, items) {
  const names = new Set();
  const itemNames = (items || []).map((i) => (i.item || '').trim()).filter(Boolean);
  const botTexts = (history || []).filter((h) => h.role === 'bot').map((h) => h.text || '');
  for (const text of botTexts) {
    const lower = text.toLowerCase();
    for (const name of itemNames) {
      if (name.length < 3) continue;
      if (lower.includes(name.toLowerCase())) names.add(name);
    }
  }
  return [...names];
}

/**
 * Main entry: interactive, dynamic recommendations.
 */
function getRecommendations(message, menu, history = []) {
  if (!message || typeof message !== 'string') {
    return pickTemplate(GREETING_RESPONSES);
  }

  const items = menu?.items || [];
  if (items.length === 0) {
    return "Menu is loading. Give it a sec and try again.";
  }

  const contextText = (history || []).slice(-6).map((h) => h.text).join(' ');
  const intent = extractIntent(message, contextText);
  const mentioned = inferStage(history);

  // Order summary: list items discussed so far
  if (intent.keywords.has('summary')) {
    const discussed = extractMentionedItems(history, items);
    if (discussed.length === 0) {
      return "You haven't picked anything yet — want me to suggest something?";
    }
    const withPrice = discussed.slice(0, 6).map((name) => {
      const it = items.find((i) => (i.item || '').trim().toLowerCase() === name.toLowerCase());
      return it ? `${name}${formatPrice(it.price)}` : name;
    });
    const list = withPrice.length <= 2 ? withPrice.join(' and ') : withPrice.slice(0, -1).join(', ') + ' and ' + withPrice[withPrice.length - 1];
    return `So far you've got: ${list}. Want to add anything?`;
  }

  const seed = Date.now() % 1e6;
  const leadIn = pickTemplate(LEAD_INS);

  // Decide target course: explicit intent, or inferred "next step"
  let targetCourse = intent.course || suggestNextCourse(mentioned);

  const eligible = filterItems(items, intent, targetCourse);
  const fallbackAll = filterItems(items, intent, null);

  const pool = eligible.length > 0 ? eligible : fallbackAll;
  const count = Math.min(3, Math.max(1, Math.floor(pool.length / 2) + 1));
  const chosen = pick(pool, count, seed);

  if (chosen.length === 0) {
    return pickTemplate(VAGUE_RESPONSES);
  }

  const formatted = chosen.map((c) => ({
    name: c.item,
    price: formatPrice(c.price),
  }));

  let reply;

  if (chosen.length === 1) {
    const t = pickTemplate(SINGLE_TEMPLATES);
    reply = t.replace(/{lead}/g, leadIn).replace(/{item}/g, formatted[0].name).replace(/{price}/g, formatted[0].price);
  } else if (chosen.length === 2) {
    const t = pickTemplate(PAIR_TEMPLATES);
    reply = t
      .replace(/{item1}/g, formatted[0].name)
      .replace(/{p1}/g, formatted[0].price)
      .replace(/{item2}/g, formatted[1].name)
      .replace(/{p2}/g, formatted[1].price);
  } else {
    const t = pickTemplate(TRIPLE_TEMPLATES);
    reply = t
      .replace(/{item1}/g, formatted[0].name)
      .replace(/{p1}/g, formatted[0].price)
      .replace(/{item2}/g, formatted[1].name)
      .replace(/{p2}/g, formatted[1].price)
      .replace(/{item3}/g, formatted[2].name)
      .replace(/{p3}/g, formatted[2].price);
  }

  // Add next-course nudge: suggest the logical next step (complete the order)
  const nudgeCourse = targetCourse === 'appetizer' ? 'main' : targetCourse === 'main' ? 'drink' : targetCourse === 'drink' ? 'dessert' : null;
  if (nudgeCourse && NEXT_COURSE_PROMPTS[nudgeCourse] && Math.random() > 0.4) {
    reply += " " + pickTemplate(NEXT_COURSE_PROMPTS[nudgeCourse]);
  }

  return reply;
}

module.exports = { getRecommendations };
