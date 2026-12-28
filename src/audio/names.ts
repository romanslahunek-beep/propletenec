import names from './names.json'

const strip = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const slugs = new Set(names.map(strip))

/**
 * Název souboru s nahrávkou jména, nebo null, když ho nahrané nemáme.
 * Na háčcích a velikosti nezáleží, příjmení, čísla a smajlíky přeskočí.
 */
export function nameSlug(name: string): string | null {
  return strip(name).split(/[^a-z]+/).find((word) => slugs.has(word)) ?? null
}
