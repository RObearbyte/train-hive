/**
 * Race tiers: A (main goal, red), B (yellow), C (light blue). The database stores the letter;
 * the colours are theme tokens (`tierA` / `onTierA`, ...). A tier is always shown with its
 * letter and name, never by colour alone.
 */
import type { RaceTier } from '@/lib/database.types';
import type { ColorToken } from '@/ui/theme/colors';

export const RACE_TIERS: readonly RaceTier[] = ['A', 'B', 'C'];

export type TierInfo = {
  tier: RaceTier;
  /** "A tier" */
  label: string;
  /** One line for the picker. */
  description: string;
  fill: ColorToken;
  onFill: ColorToken;
};

const TIER_INFO: Record<RaceTier, TierInfo> = {
  A: { tier: 'A', label: 'A tier', description: 'Main goal race', fill: 'tierA', onFill: 'onTierA' },
  B: { tier: 'B', label: 'B tier', description: 'Important race', fill: 'tierB', onFill: 'onTierB' },
  C: { tier: 'C', label: 'C tier', description: 'Training or fun race', fill: 'tierC', onFill: 'onTierC' },
};

export function tierInfo(tier: RaceTier): TierInfo {
  return TIER_INFO[tier];
}

export function isRaceTier(value: unknown): value is RaceTier {
  return typeof value === 'string' && (RACE_TIERS as readonly string[]).includes(value);
}
