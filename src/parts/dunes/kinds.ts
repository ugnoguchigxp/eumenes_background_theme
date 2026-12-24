import { duneKinds, type DuneKind } from "../../algorithms/dune";

/** The dunes that lie in the sand sea: the low ones over the great ones and between them. */
const { low, ...great } = duneKinds;
export const greatDunes = great;
export type GreatDune = keyof typeof greatDunes;
export const smallDunes: DuneKind = low;
