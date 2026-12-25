// Notes and the drive log outlive app versions, so never trust their shape.
const isRecord = value => !!value && typeof value === 'object' && !Array.isArray(value);
const parse = text => { try { return JSON.parse(text); } catch { return null; } };

export function normalizeNotes(value) {
  if (!isRecord(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, list]) => Array.isArray(list))
    .map(([name, list]) => [name, list.filter(note => isRecord(note) && typeof note.text === 'string')]));
}
export function normalizeLog(value) {
  return Array.isArray(value) ? value.filter(isRecord) : [];
}
export const readNotes = text => normalizeNotes(parse(text));
export const readLog = text => normalizeLog(parse(text));
