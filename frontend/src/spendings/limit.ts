const STEP = 200;

/** How many entries the address asks for. Anyone can type anything there, so all but the steps of the page count as the first. */
export function limitIn(text: unknown): number {
  // Six digits are more entries than any household has, and still a number the backend can read.
  const limit =
    typeof text === "string" && /^\d{1,6}$/.test(text) ? Number(text) : 0;
  return limit > 0 && limit % STEP === 0 ? limit : STEP;
}

export function nextLimit(limit: number): number {
  return limit + STEP;
}
