const LANGUAGES = new Set(['Auto', 'English', 'हिन्दी']);
const STYLES = new Set(['Balanced', 'Concise', 'Detailed']);

export function normalizeImportedProfile(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (typeof value.name !== 'string' || !value.name.trim()) return null;
  if (!LANGUAGES.has(value.language) || !STYLES.has(value.style)) return null;
  return {
    name: value.name.trim().slice(0, 40),
    language: value.language,
    style: value.style
  };
}
