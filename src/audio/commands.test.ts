import { expect, it } from 'vitest'
import { matchCommand } from './commands'

it.each([
  ['Další', 'next'],
  ['další tah prosím', 'next'],
  ['Zopakuj', 'repeat'],
  ['zopakuj to', 'repeat'],
  ['Pauza.', 'pause'],
  ['pokračuj', 'resume'],
  ['Spadl jsem', 'fell'],
  ['já jsem spadla', 'fell'],
  ['levá ruka na červenou', null],
  ['', null],
])('%s → %s', (text, command) => expect(matchCommand(text)).toBe(command))
