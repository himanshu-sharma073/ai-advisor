/**
 * Fetches menu data from Frisco Basecamp APIs.
 * Food: https://data.friscobasecamp.com/.netlify/functions/data
 * Drinks: https://data.friscobasecamp.com/.netlify/functions/data?type=drinks
 */

const FOOD_URL = 'https://data.friscobasecamp.com/.netlify/functions/data';
const DRINKS_URL = 'https://data.friscobasecamp.com/.netlify/functions/data?type=drinks';
const CACHE_MS = 5 * 60 * 1000; // 5 minutes

let cachedMenu = null;
let cacheTime = 0;

// Derive tags from section, item name, and description
function deriveTags(section, item, subItem, description) {
  const tags = new Set();
  const text = `${section} ${item} ${subItem || ''} ${description || ''}`.toLowerCase();

  // Section-based tags
  const sectionMap = {
    'PASTA RIGATONI': ['pasta'],
    'WINGS': ['wings'],
    'SPECIALS !!!': ['special'],
    'APPETIZERS /SEETAN': ['appetizer', 'veg'],
    'MOMO / DUMPLINGS': ['momo', 'dumpling'],
    'CHOWMEIN/ NOODLES': ['noodle', 'chowmein'],
    'THALI SET': ['thali'],
    'KHAJA SET': ['khaja'],
    'THUKPA': ['thukpa', 'soup'],
    'BIRYANI': ['biryani'],
    'FRIED RICE': ['fried rice'],
    'TANDOORI': ['tandoori'],
    'VEG CURRY': ['veg', 'curry', 'vegetarian'],
    'NON - VEG CURRY': ['non-veg', 'curry'],
    'BREADS': ['bread'],
    "KID'S MENU": ['kid'],
    'SOUPS': ['soup'],
    'SIDES': ['side'],
    'BEVERAGES': ['drink', 'beverage'],
    'DESSERT': ['dessert', 'sweet'],
    // Drinks sections
    'BaseCamp Signature Drinks': ['drink', 'cocktail'],
    'Cocktails': ['drink', 'cocktail'],
    'Community Cocktails': ['drink', 'cocktail'],
    'Mocktails (Non-Alcoholic)': ['drink', 'mocktail', 'veg'],
    'Hi Teas': ['drink', 'cocktail'],
    'Margarita': ['drink', 'margarita'],
    'Shots': ['drink', 'shot'],
    'Bourbon': ['drink', 'bourbon'],
    'Scotch': ['drink', 'scotch'],
    'Cognac': ['drink', 'cognac'],
    'Vodka': ['drink', 'vodka'],
    'Gin': ['drink', 'gin'],
    'Rum': ['drink', 'rum'],
    'Whisky': ['drink', 'whisky'],
    'Tequilla': ['drink', 'tequila'],
    'Liquors': ['drink', 'liquor'],
    'Draft Beer(12oz|24oz)': ['drink', 'beer'],
    'Bottle Beers': ['drink', 'beer'],
    'Nepali Imported Beer': ['drink', 'beer'],
    'Bottle Beer (Zero Alcohol)': ['drink', 'beer'],
    'Seltzers': ['drink', 'seltzer'],
    'Soju': ['drink', 'soju'],
    'Wine': ['drink', 'wine'],
  };
  (sectionMap[section] || []).forEach((t) => tags.add(t));

  // Text-based tags
  if (/\b(spicy|hot|habanero|chilli|chili)\b/i.test(text)) tags.add('spicy');
  if (/\b(sweet|honey|mango|strawberry|sugar)\b/i.test(text)) tags.add('sweet');
  if (/\b(veg|vegetable|vegetarian|vegan|paneer|tofu)\b/i.test(text)) tags.add('veg');
  if (/\b(chicken|meat|mutton|pork|goat|lamb|shrimp|buffalo|badel|sekuwa)\b/i.test(text)) tags.add('non-veg');
  if (/\b(creamy|cream|butter)\b/i.test(text)) tags.add('creamy');
  if (/\b(cheap|budget|affordable)\b/i.test(text)) tags.add('cheap');
  const price = parseFloat(text.match(/\$?(\d+\.?\d*)/)?.[1] || '0');
  if (price > 0 && price <= 10) tags.add('budget');

  return [...tags];
}

function flattenApiResponse(data) {
  const items = [];
  const sections = data.sections || [];

  for (const section of sections) {
    const sectionItems = data[section];
    if (!Array.isArray(sectionItems)) continue;

    for (const it of sectionItems) {
      const fullName = it.subItem ? `${it.item} (${it.subItem})` : it.item;
      items.push({
        item: fullName,
        price: String(it.price || ''),
        description: it.description || '',
        imageUrl: it.imageUrl || null,
        section,
        tags: deriveTags(section, it.item, it.subItem, it.description),
      });
    }
  }

  return items;
}

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  return res.json();
}

/**
 * Fetch and merge food + drinks menu.
 * Returns { sections, items } with flattened items and derived tags.
 */
async function loadMenu() {
  if (cachedMenu && Date.now() - cacheTime < CACHE_MS) {
    return cachedMenu;
  }

  try {
    const [foodData, drinksData] = await Promise.all([
      fetchJson(FOOD_URL),
      fetchJson(DRINKS_URL),
    ]);

    const foodItems = flattenApiResponse(foodData);
    const drinksItems = flattenApiResponse(drinksData);

    cachedMenu = {
      sections: [...(foodData.sections || []), ...(drinksData.sections || [])],
      items: [...foodItems, ...drinksItems],
    };
    cacheTime = Date.now();
    return cachedMenu;
  } catch (err) {
    console.error('Menu fetch failed:', err.message);
    if (cachedMenu) return cachedMenu;
    throw err;
  }
}

/**
 * Get menu (cached). Resolves to { sections, items }.
 */
async function getMenu() {
  return loadMenu();
}

module.exports = { getMenu, loadMenu };
