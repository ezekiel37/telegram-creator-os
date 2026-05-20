export function toIsoDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function toUtcHourStart(date = new Date()): string {
  const copy = new Date(date);
  copy.setUTCMinutes(0, 0, 0);
  return copy.toISOString();
}
