import type { Layout } from "./kind";
import { park } from "./park";
import { quay } from "./quay";
import { square } from "./square";
import { steps } from "./steps";
import { street } from "./street";

export type * from "./kind";
export const layouts = {
	square,
	street,
	steps,
	quay,
	park,
} satisfies Record<string, Layout>;
export type LayoutName = keyof typeof layouts;
