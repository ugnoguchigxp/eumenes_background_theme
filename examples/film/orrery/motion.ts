import { smooth } from "../../../src/algorithms/vector";

export const duration = 6;

export function at(t: number) {
	const lid = smooth(0.2, 1.2, t) - smooth(4.8, 5.8, t);
	const lift = smooth(1.2, 2.1, t) - smooth(3.9, 4.8, t);
	const angle = 2 * Math.PI * smooth(1.7, 4.3, t);
	return { lid, lift, angle };
}
