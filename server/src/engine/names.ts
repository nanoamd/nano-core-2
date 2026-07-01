import { pick, randInt } from './rng.js';

/**
 * Pools used by the simulated data source to fabricate believable memecoin
 * tokens and wallet aliases. Purely cosmetic — swapping in a real on-chain
 * data source would replace these with live token metadata.
 */

const TOKEN_PREFIXES = [
  'Doge', 'Pepe', 'Shiba', 'Bonk', 'Wif', 'Floki', 'Turbo', 'Moon', 'Chad',
  'Wojak', 'Giga', 'Baby', 'Mega', 'Cato', 'Frog', 'Ape', 'Degen', 'Sol',
  'Based', 'Nyan', 'Rekt', 'Fomo', 'Lambo', 'Pump', 'Rocket', 'Ninja',
];

const TOKEN_SUFFIXES = [
  'inu', 'coin', 'cat', 'dog', 'moon', 'x', 'ai', 'fi', 'dao', 'verse',
  'chain', 'swap', 'labs', 'army', 'gang', 'world', '2.0', 'king', 'lord',
];

const WALLET_ALIASES = [
  'Whale', 'Sniper', 'Alpha', 'Sigma', 'Oracle', 'Phantom', 'Ghost', 'Titan',
  'Vortex', 'Nova', 'Falcon', 'Reaper', 'Midas', 'Cipher', 'Nomad', 'Zenith',
  'Apex', 'Comet', 'Onyx', 'Quartz', 'Raven', 'Saber', 'Vega', 'Wraith',
];

export function makeTokenSymbol(): string {
  const p = pick(TOKEN_PREFIXES).toUpperCase().slice(0, 4);
  return p + randInt(0, 9);
}

export function makeTokenName(): { name: string; symbol: string } {
  const prefix = pick(TOKEN_PREFIXES);
  const suffix = pick(TOKEN_SUFFIXES);
  const name = `${prefix} ${suffix.charAt(0).toUpperCase() + suffix.slice(1)}`;
  const symbol = (prefix.slice(0, 4) + suffix.slice(0, 2)).toUpperCase();
  return { name, symbol };
}

export function makeWalletLabel(index: number): string {
  return `${pick(WALLET_ALIASES)} #${String(index + 1).padStart(2, '0')}`;
}
