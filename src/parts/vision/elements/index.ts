import type { InElement, Solid } from "./base";
import { dark } from "./dark";
import { earth } from "./earth";
import { light } from "./light";
import { thunder } from "./thunder";
import { water } from "./water";
import { wind } from "./wind";

/** All of the elements but fire, which was here before them (../picture.ts). */
export const inElements: Record<Solid, InElement> = {
	water,
	earth,
	wind,
	thunder,
	dark,
	light,
};
