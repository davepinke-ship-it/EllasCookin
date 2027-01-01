export function normalizeUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getDomainFromUrl(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/**
 * Derive a clean, readable fallback title from a recipe URL's path slug.
 * Example: ".../good-old-fashioned-pancakes/" -> "Good Old Fashioned Pancakes"
 */
export function extractTitleFromUrlSlug(rawUrl) {
  try {
    const u = new URL(normalizeUrl(rawUrl));
    const segments = u.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !/^\d+$/.test(s))
      .filter((s) => !/^(recipe|recipes|food|cooking|index\.html?)$/i.test(s));

    const last = segments[segments.length - 1];
    if (!last) {
      return getDomainFromUrl(u.href);
    }

    const cleaned = decodeURIComponent(last)
      .replace(/\.(html?|php|aspx?)$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) return getDomainFromUrl(u.href);

    return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
  } catch {
    return '';
  }
}

/**
 * Clean common site-name suffixes from page titles like "Borscht | Allrecipes".
 */
function cleanFetchedTitle(title) {
  if (!title) return '';
  return title
    .replace(/\s*[|\-–—•]\s*(Allrecipes|NYT Cooking|Food Network|Bon App[eé]tit|Serious Eats|BBC Good Food|Delish|Tasty|Epicurious|Simply Recipes|King Arthur Baking).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Try to fetch the real page title via Microlink metadata API with a short timeout,
 * falling back to the URL slug title if unavailable.
 */
export async function fetchRecipeTitle(rawUrl) {
  const normalized = normalizeUrl(rawUrl);
  const fallback = extractTitleFromUrlSlug(normalized);
  if (!normalized) return '';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return fallback;
    const json = await res.json();
    const fetched = cleanFetchedTitle(json?.data?.title || '');
    return fetched || fallback;
  } catch {
    clearTimeout(timer);
    return fallback;
  }
}
