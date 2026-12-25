/** The house's piles (../shapes.ts), of its own stuffs. */
import * as shapes from "../shapes";
import { type Stuff, stuffNumber } from "./stuffs";

export const createHeap = (chance: () => number) =>
	shapes.createHeap(stuffNumber, chance);
export type Heaped = shapes.Heaped<Stuff>;
