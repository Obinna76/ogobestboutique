/**
 * Turns a bank account name into a readable name. Banks return it in capitals
 * ("ADAEZE OKAFOR"), so this gives "Adaeze Okafor". Client-safe.
 */
export function toTitleCase(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, letter: string) => `${sep}${letter.toUpperCase()}`);
}
