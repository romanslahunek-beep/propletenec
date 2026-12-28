/** Hlasy modelu Supertonic 3, pro každý je složka v public/audio/cs. První je výchozí. */
export const VOICES = [
  { id: 'F2', label: 'Klára' },
  { id: 'F3', label: 'Tereza' },
  { id: 'M1', label: 'Martin' },
  { id: 'M3', label: 'Petr' },
] as const

export type VoiceId = (typeof VOICES)[number]['id']
