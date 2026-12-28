import names from './names.json'

const strip = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

const slugs = new Set(names.map(strip))

/** Název souboru s nahrávkou jména, nebo null, když ho nahrané nemáme. Na háčcích a velikosti nezáleží. */
export function nameSlug(name: string): string | null {
  const slug = strip(name)
  return slugs.has(slug) ? slug : null
}
