/** Normalize stored target audience entries for display. */
export function normalizeTargetAudience(
  items: string[] | null | undefined
): string[] {
  return (items ?? []).map((item) => item.trim()).filter(Boolean);
}

/** Parse a newline-separated textarea value into audience items. */
export function parseTargetAudienceInput(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
