// A link inside the app changes only the hash. Swapping the cabinet is handled live,
// so only a different country or person needs the page loaded afresh.
function paramOf(hash: string, key: string): string | null {
  return new URLSearchParams(hash.replace(/^#/, '')).get(key);
}

export function reloadNeeded(oldHash: string, newHash: string, shownCountry: string): boolean {
  if (!/(?:country|cabinet|person)=/.test(newHash)) return false;
  const country = paramOf(newHash, 'country');
  if (country !== null && country !== (paramOf(oldHash, 'country') ?? shownCountry)) return true;
  const person = paramOf(newHash, 'person');
  if (person !== null && person !== paramOf(oldHash, 'person')) return true;
  return paramOf(newHash, 'cabinet') === null;
}
