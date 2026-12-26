/** A whole person: their shape, and everything on it. Needs no screen. */
import { gives, padded } from "./wear-overs";
import { dice, type Person } from "./asked";
import { adorner } from "./extras";
import { cane } from "./extras-cane";
import { hairdresser } from "./hair";
import { layer } from "./laid-over";
import type { Model } from "./model";
import { type Made, maker } from "./person";
import type { Piece } from "./piece";
import { clear, type Pose, poses, taken } from "./pose";
import { type Rig, rigOf } from "./rig";
import { rounded } from "./rounded";
import { shoemaker } from "./shoes";
import { tailor } from "./wear";

export interface Dressed {
	person: Person;
	made: Made;
	pieces: Piece[];
	/** Those of them that are sewn, as they lie on the body: what is put on later goes over them. */
	clothes: Piece[];
	/** The skin that is still seen: corners, three a triangle. */
	bare: Uint16Array;
	/** Where the skin's corners are drawn: a little within themselves where cloth lies on them. */
	skin: Float32Array;
	/** How high the soles raise them. */
	lift: number;
	/** How they stand, with their arms clear of the clothes. */
	fit: Pose;
}
/** Remembers the last few: a new hairdo asks for no new body, nor a new face for new clothes. */
function kept<In extends unknown[], Out>(
	make: (...all: In) => Out,
	key: (...all: In) => unknown,
	many = 4,
) {
	const all = new Map<string, Out>();
	return (...asked: In): Out => {
		const name = JSON.stringify(key(...asked));
		const out = all.get(name) ?? make(...asked);
		all.delete(name);
		all.set(name, out);
		if (all.size > many) all.delete(all.keys().next().value!);
		return out;
	};
}
const bodyOf = ({
	seed,
	bodySeed,
	sex,
	age,
	origin,
	variety,
	drawn,
	likeness,
	body,
}: Person) => [
	seed,
	bodySeed,
	sex,
	age,
	origin,
	variety,
	drawn,
	likeness,
	body,
];
const shapeOf = (person: Person) => {
	const { looks, kinds, face, mood } = person;
	return [
		bodyOf(person),
		padded(person),
		looks,
		kinds,
		face,
		mood,
		person.look.relief,
		person.portrait,
		person.look.lidBalance,
		person.look.smileWidth,
	];
};
/** Brow and eye share the room there is: ./face-rules.ts. Too little of it moves for clothes to be made anew. */
const faceOf = (person: Person) => {
	const { brow, browUp, browThick, browApart } = person.look;
	return [shapeOf(person), brow, browUp, browThick, browApart];
};
const extra = new Set([
	"glasses",
	"earrings",
	"watch",
	"necklace",
	"gloves",
	"glovesColour",
]);
const clothesOf = ({ wear }: Person) =>
	Object.entries(wear).filter(([name]) => !extra.has(name));

export function dresser(model: Model) {
	const rig: Rig = rigOf(model);
	const make = kept(maker(model), faceOf);
	// A collar goes round the chin and jaw as well.
	const wear = kept(tailor(model, rig), (_, person) => [
		shapeOf(person),
		clothesOf(person),
	]);
	const shoe = kept(shoemaker(model, rig), (_, person) => [
		bodyOf(person),
		clothesOf(person),
	]);
	const adorn = kept(adorner(model, rig), (_, person) => [
		shapeOf(person),
		person.wear,
	]);
	const over = kept(layer(rig), (_, person) => [shapeOf(person), person.wear]);
	const hair = kept(hairdresser(model, rig), (_, person) => [
		shapeOf(person),
		person.wear,
		person.hair,
		person.look,
	]);
	return {
		rig,
		/** The same shape with its eyes shut. */
		shut: (person: Person) =>
			make({
				...person,
				mood: { ...person.mood, blinkLeft: 1, blinkRight: 1 },
			}),
		dress(person: Person): Dressed {
			const made = make(person);
			const worn = wear(made, person);
			const shod = shoe(made, person);
			const { skin } = model.parts;
			const drawn = made.at.slice();
			worn.pressed.forEach((deep, v) => {
				for (let i = v * 3; i < v * 3 + 3; i++)
					drawn[i]! -= (made.normal[i]! * deep) / 1000;
			});
			const bare = new Uint16Array(skin.length);
			let count = 0;
			for (let i = 0; i < skin.length; i += 3) {
				const under = [0, 1, 2].every(
					(k) => worn.hidden[skin[i + k]!] || shod.hidden[skin[i + k]!],
				);
				if (!under) for (let k = 0; k < 3; k++) bare[count++] = skin[i + k]!;
			}
			const laid = over(made, person, worn.pieces);
			const dressed = [...worn.pieces, ...laid.over];
			const pieces = [
				...worn.pieces,
				...laid.pieces,
				...shod.pieces,
				...adorn(made, person, worn.pieces),
				...hair(made, person, dressed),
			];
			const sewn = new Set(worn.pieces);
			const { joints } = made;
			const fit = clear(
				rig,
				joints,
				taken(
					(poses[person.pose] ?? poses.plain!).make(),
					dice(person.seed * 7 + 5).in,
					person,
				),
				[made, ...pieces],
				person,
				gives(person),
			);
			// Arms swing past what hangs behind them, and not into it.
			const { slung, shoulders } = person.wear;
			if (shoulders === "cloak" || shoulders === "shawl")
				fit.arms.left.back = fit.arms.right.back = 0.4;
			if (slung === "shoulderBag") fit.arms.left.back = 0.2;
			if (person.pose === "cane")
				pieces.push(cane(rig, joints, fit, person.age, shod.lift));
			return {
				person,
				made,
				pieces: pieces.map((it) => (sewn.has(it) ? rounded(it) : it)),
				clothes: dressed,
				bare: bare.slice(0, count),
				skin: drawn,
				lift: shod.lift,
				fit,
			};
		},
	};
}
