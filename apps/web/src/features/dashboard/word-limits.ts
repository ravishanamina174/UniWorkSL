export function countWords(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/u).length : 0;
}

export function acceptsWordEdit(current: string, next: string, maxWords: number, maxLength: number) {
  return next.length <= maxLength && (countWords(next) <= maxWords || countWords(next) < countWords(current));
}

export function appendWithinLimits(current: string, addition: string, maxWords: number, maxLength: number): string | null {
  const text = addition.trim();
  if (!text) return current;
  const separator = current && !/\s$/u.test(current) ? " " : "";
  const next = `${current}${separator}${text}`;
  return next.length <= maxLength && countWords(next) <= maxWords ? next : null;
}
