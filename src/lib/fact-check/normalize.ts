export function normalizeClaim(claim: string) {
  return claim
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}