/**
 * Finding the screen texts in the code (for npm run i18n and tests/i18n.test.ts).
 * A text is the first argument of t(...), written as a plain "double-quoted" string.
 */

/** Every t("...") key in the given source texts. */
export function textKeys(sources: string[]): Set<string> {
  const keys = new Set<string>();
  const pattern = /\bt\(\s*"((?:[^"\\]|\\.)*)"/g;
  for (const source of sources) {
    // Comments can show t("...") as an example: they are left out.
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    for (const match of code.matchAll(pattern)) keys.add(JSON.parse(`"${match[1]}"`) as string);
  }
  return keys;
}

function placeholders(text: string): Set<string> {
  return new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string));
}

/**
 * Why a translation's {placeholders} do not fit its English key, or null when they fit.
 * Every placeholder of the translation must be one the key has. The key's {namePossessive} ("Ana's", English only)
 * may be written {name} in a translation. A translation may leave out a placeholder only if it is a possessive.
 */
export function placeholderProblem(key: string, translation: string): string | null {
  const inKey = placeholders(key);
  const allowed = new Set(inKey);
  for (const p of inKey) if (p.endsWith("Possessive")) allowed.add(p.slice(0, -"Possessive".length));
  const inTranslation = placeholders(translation);
  const extra = [...inTranslation].filter((p) => !allowed.has(p));
  if (extra.length > 0) return `unknown {${extra.join("}, {")}}`;
  const lost = [...inKey].filter((p) => !p.endsWith("Possessive") && !inTranslation.has(p));
  if (lost.length > 0) return `missing {${lost.join("}, {")}}`;
  return null;
}
