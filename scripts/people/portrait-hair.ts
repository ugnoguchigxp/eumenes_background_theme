import type { Person } from "./asked";
import { hairdresser, hairKinds, plainHair } from "./hair";
import { headReader } from "./hair-head";
import type { Model } from "./model";
import type { Made } from "./person";
import { type PortraitCard, step, strength } from "./portrait-card";
import { rigOf } from "./rig";

type Hair = NonNullable<PortraitCard["hair"]>;
// Direction of brushing and curl are properties of the cut. Compare the silhouette
// separately, after growing the hair on the actual skull.
const flows: Record<NonNullable<Hair["flow"]>, string[]> = {
	side: [
		"sidePart",
		"sweptWaves",
		"pixie",
		"bob",
		"wavyBob",
		"undercut",
		"mediumWaves",
	],
	back: ["sweptBack", "quiff", "backWaves", "slick", "elder"],
	forward: ["short", "messy", "waves", "bangsBob", "tightCurls", "fluffy"],
	center: ["curtain", "long", "shoulder", "longWaves"],
	tied: ["bun", "looseBun", "ponytail", "lowTail", "pigtails", "braid"],
	loose: [
		"curly",
		"bigCurls",
		"cloudCurls",
		"afro",
		"shortAfro",
		"wildElder",
		"shortLocs",
		"twists",
		"longLocs",
	],
};
const texture = (cut: string) =>
	/Afro|afro|Locs|twists/.test(cut)
		? 3
		: /[cC]url|fluffy|wildElder/.test(cut)
			? 2
			: /[wW]av|elder|looseBun/.test(cut)
				? 1
				: 0;
const lengths = { short: 1.68, ear: 2, jaw: 2.43, shoulder: 3.28, long: 5.45 };
export function hairSearch(model: Model) {
	const rig = rigOf(model);
	const skullOf = headReader(model, rig);
	const grow = hairdresser(model, rig);
	return (person: Person, made: Made, card: Hair) => {
		const parted = !!(card.parting || card.frontLift || card.sweep);
		const current = person.hair;
		// The ratio reads from left to right in a frontal portrait.
		const ratio = Number(card.parting?.[0] ?? 7) - 5;
		const plain = {
			...plainHair,
			part: parted ? Math.sign(ratio) : card.flow === "side" ? 0.8 : 0,
			partDepth: (Math.abs(ratio) - 2) / 2,
			frontLift: card.frontLift ? strength(card.frontLift) : 0,
			sweep: card.sweep ? strength(card.sweep) : 0,
			grey: card.grey
				? [0, 0.12, 0.35, 0.62, 0.9][step(card.grey) + 2]!
				: person.hair.grey,
			recess:
				card.hairline === "temples"
					? 0.65
					: card.hairline === "receding"
						? 0.38
						: 0,
			bald:
				card.hairline === "receding"
					? ("receding" as const)
					: ("none" as const),
		};
		if (card.length === "bare" || card.length === "cropped") {
			return {
				hair: {
					...plain,
					bald: card.length === "bare" ? ("horseshoe" as const) : plain.bald,
				},
				distance: 0,
				count: 1,
			};
		}
		if (
			!card.length &&
			!card.sides &&
			!card.forehead &&
			!card.flow &&
			!card.texture &&
			!card.volume &&
			(!parted || (current.kind === "sidePart" && current.bald === "none"))
		) {
			return {
				hair: {
					...current,
					...(card.parting && { part: plain.part, partDepth: plain.partDepth }),
					...(card.frontLift && { frontLift: plain.frontLift }),
					...(card.sweep && { sweep: plain.sweep }),
					grey: plain.grey,
					...(card.hairline ? { bald: plain.bald, recess: plain.recess } : {}),
				},
				count: 0,
				distance: 0,
			};
		}
		const skull = skullOf(made, []);
		const height = skull.crown - skull.eye;
		const span = 2 * made.drawing.half;
		const requested = card.length && lengths[card.length];
		const target = {
			fall: requested ?? 1,
			top: 0.22 + 0.064 * step(card.volume),
			width: 1.55 + 0.185 * step(card.sides),
			front: 0.44 + 0.14 * step(card.forehead),
		};
		const hairOnly = { ...person, look: { ...person.look, beard: "none" } };
		const want = card.texture
			? ["straight", "wavy", "curly", "coiled"].indexOf(card.texture)
			: undefined;
		let best:
			| { hair: Person["hair"]; distance: number; measured: typeof target }
			| undefined;
		let count = 0;
		// The categorical penalty is a lower bound on the distance for the cut.
		const possible = hairKinds
			.filter(({ name }) => (parted ? name === "sidePart" : name !== "buzz"))
			.map(({ name: kind }) => {
				const curl = want === undefined ? 0 : Math.abs(texture(kind) - want);
				const against = card.flow && !flows[card.flow].includes(kind);
				return { kind, penalty: curl * 8 + (against ? 5 : 0) };
			})
			.sort((a, b) => a.penalty - b.penalty);
		for (const { kind, penalty } of possible) {
			if (best && penalty >= best.distance) break;
			for (const full of [-0.6, 0, 0.6])
				for (const long of [-0.7, 0.45]) {
					const hair = {
						...plain,
						kind,
						long,
						full,
						fringe: 0 - 0.43 * step(card.forehead),
						// Recession already lifts the edge by 16 mm in hairline.ts.
						line: Math.max(
							-1,
							0.38 * step(card.forehead) -
								(plain.bald === "receding" ? 1.5 : 0),
						),
					};
					const pieces = grow(made, { ...hairOnly, hair }, []);
					let high = -Infinity,
						low = Infinity,
						side = 0;
					const fringe = Array<number>(5).fill(skull.crown);
					for (const { at } of pieces)
						for (let i = 0; i < at.length; i += 3) {
							const x = at[i]!,
								y = at[i + 1]!,
								z = at[i + 2]!;
							high = Math.max(y, high);
							low = Math.min(y, low);
							if (y > skull.ear.low) side = Math.max(side, Math.abs(x));
							const cell = Math.floor((x / span) * 8 + 2.5);
							if (z > skull.c[2] + span * 0.28 && cell >= 0 && cell < 5)
								fringe[cell] = Math.min(fringe[cell]!, y);
						}
					count++;
					const measured = {
						fall: (skull.crown - low) / height,
						top: (high - skull.crown) / height,
						width: (2 * side) / span,
						front: (fringe.sort((a, b) => a - b)[2]! - skull.brow) / height,
					};
					const distance =
						penalty +
						(requested ? ((measured.fall - target.fall) / 0.36) ** 2 : 0) +
						(card.volume ? ((measured.top - target.top) / 0.115) ** 2 : 0) +
						(card.sides ? ((measured.width - target.width) / 0.23) ** 2 : 0) +
						(card.forehead ? ((measured.front - target.front) / 0.23) ** 2 : 0);
					if (Number.isFinite(distance) && (!best || best.distance > distance))
						best = { hair, distance, measured };
				}
		}
		if (!best) throw new Error("No finite hair silhouette");
		return { ...best, count, target };
	};
}
