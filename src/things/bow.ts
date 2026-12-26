import { line, meshOf, post, solid, swept } from "../algorithms/solid";
import { add, gently, mix, sub, unit, type V } from "../algorithms/vector";
import { type Part, thing } from "./kit/thing";
import { woods } from "./kit/woods";

/** Metres from the middle of its handle to where it begins to bend, and of how many pieces each half is that bend by themselves. */
const HANDLE = 0.07;
const PIECES = 3;
/** How thick it is across, by its handle and at its ends; and how thick the other way. */
const ACROSS = [0.032, 0.014] as const;
const DEEP = [0.02, 0.01] as const;
/** How thick its handle is where the hand is. */
const WAIST = 0.028;
/** The string, an arrow, and how far the arrow stands out before the handle when it is drawn. */
const STRING = 0.0045;
const SHAFT = 0.009;
const BEYOND = 0.06;
/** How far over the middle of the handle an arrow lies: over the hand. */
const OVER = 0.052;

export const bow = thing({
	means:
		"A bow with its string and an arrow to it, held in one hand by its handle: one can string it, draw it and shoot; the arrow is there only then",
	values: {
		long: {
			means: "how long it is, strung",
			usual: 1.3,
			least: 0.8,
			most: 1.8,
		},
		like: {
			means:
				"how it is bent: in one bend, or with its ends turned forward again",
			usual: "plain",
			of: ["plain", "recurved"],
		},
		wood: { means: "what wood it is of", usual: "walnut", of: woods },
	},
	make({ long, like, wood }) {
		// It lies flat, its string to those who stand before it, its upper end to the thumb of the right hand: to -x.
		const half = long / 2;
		const brace = 0.13 * long;
		const y = ACROSS[0] / 2;
		const ends = like === "recurved" ? 0.84 : 0.97;
		/** How far to the string its middle line is, from the handle to the end. */
		const bends = (u: number) =>
			like === "recurved"
				? brace *
					(u < ends
						? gently(u / ends) * 0.96
						: 0.96 - 0.5 * ((u - ends) / (1 - ends)) ** 1.6)
				: brace * u ** 1.7;
		const fore = -brace / 2;
		const at = (s: number, u: number): V => [
			s * mix(HANDLE, half, u),
			y,
			fore + bends(u),
		];
		const thick = (of: readonly [number, number], u: number) =>
			mix(...of, u ** 1.2);
		const sides = [
			["up", -1],
			["down", 1],
		] as const;
		const limbs = sides.flatMap(([name, s]) =>
			Array.from({ length: PIECES }, (_, k): Part => {
				const own = solid();
				// (Each goes a little into the one before, so that nothing gapes between them as they bend.)
				const from = Math.max(0, k / PIECES - 0.02);
				const u = (t: number) => mix(from, (k + 1) / PIECES, t);
				swept(
					own,
					(t) => at(s, u(t)),
					[(t) => thick(ACROSS, u(t)), (t) => thick(DEEP, u(t))],
					{ up: [0, 1, 0], rows: 7, sides: 10, even: 1 },
				);
				return {
					name: `${name}-${k}`,
					stuff: wood,
					shape: meshOf(own),
					on: `${name}-${k}`,
				};
			}),
		);
		const handle = solid();
		swept(
			handle,
			line([
				[-HANDLE - 0.012, y, fore],
				[HANDLE + 0.012, y, fore],
			]),
			[
				(t) => mix(ACROSS[0], WAIST, Math.sin(Math.PI * t)),
				(t) => (DEEP[0] + 0.008) * (1 - 0.1 * Math.sin(Math.PI * t)),
			],
			{ up: [0, 1, 0], rows: 8, sides: 12, even: 1 },
		);
		const tight = fore + bends(ends) + thick(DEEP, ends) / 2 + STRING / 2;
		const [up, down] = sides.map(([, s]): V => {
			const [x] = at(s, ends);
			return [x, y, tight];
		}) as [V, V];
		const nock: V = [-OVER, y, tight];
		const strings = (
			[
				["string-up", up],
				["string-down", down],
			] as const
		).map(([name, from]): Part => {
			const own = solid();
			post(own, from, nock, [STRING, STRING], { sides: 6 });
			return { name, stuff: "lace", shape: meshOf(own), on: name };
		});
		/** The arrow goes by the handle on the side of the palm, on the thumb. */
		const rest: V = [-OVER, y + ACROSS[0] / 2 + SHAFT / 2 + 0.002, fore];
		const far = 0.42 * long;
		const way = unit(sub(rest, nock));
		const reach = tight - fore + far + BEYOND;
		const on = (much: number) => add(nock, way, much);
		const shot = (
			name: string,
			stuff: Part["stuff"],
			make: (own: ReturnType<typeof solid>) => void,
		) => {
			const own = solid();
			make(own);
			return { name, stuff, shape: meshOf(own) };
		};
		const middle = (tight + fore) / 2;
		return {
			parts: [
				...limbs,
				{ name: "handle", stuff: "tan", shape: meshOf(handle) },
				...strings,
			],
			joints: [
				...sides.flatMap(([name, s]) =>
					Array.from({ length: PIECES }, (_, k) => ({
						name: `${name}-${k}`,
						at: at(s, k / PIECES),
						turns: { about: [0, -s, 0] as V, most: 0.2 },
					})),
				),
				{ name: "string-up", at: up },
				{ name: "string-down", at: down },
			],
			grips: {
				one: {
					palm: [0, y + WAIST / 2, fore],
					into: [0, -1, 0],
					about: WAIST,
					hangs: true,
				},
			},
			uses: Object.fromEntries(
				["bend", "string", "shoot"].map((how) => [
					how,
					{ at: [0, y, middle] as V },
				]),
			),
			strung: {
				ends: [up, down],
				nock,
				far,
				rest,
				arrow: [
					shot("shaft", "beech", (own) =>
						post(own, nock, on(reach - 0.03), [SHAFT, SHAFT], { sides: 8 }),
					),
					shot("head", "steel", (own) =>
						post(own, on(reach - 0.035), on(reach), [SHAFT * 1.7, 0.002], {
							sides: 6,
							bevel: 0.0005,
						}),
					),
					shot("feathers", "lace", (own) => {
						for (const [a, b] of [
							[0.0014, 0.034],
							[0.034, 0.0014],
						] as const)
							swept(
								own,
								line([on(0.025), on(0.13)]),
								[
									(t) => (a > b ? a * (1 - 0.7 * t ** 2) : a),
									(t) => (b > a ? b * (1 - 0.7 * t ** 2) : b),
								],
								{ up: [0, 1, 0], rows: 4, sides: 4, even: 1 },
							);
					}),
				],
			},
		};
	},
});
