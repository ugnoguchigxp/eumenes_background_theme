/** Pieces of a thing for a web page (./web.ts) put together, wherever a reader is shown the same by fewer of them. */
import { cross, length, sub, type V } from "../../src/algorithms/vector";
import type { Body, Piece, Stuff } from "./web-pack";

/** So much rougher one stuff may be than another that it is in one with: nobody sees that by its shine. */
const ROUGH = 0.1;
/** And so much, if it is no more than this share of the skin of all. */
const ANY = 0.2;
const SMALL = 0.06;
/** What has no more than that of it may be as rough as it likes: a gap, a screw, the end of a plug. */
const TINY = 0.03;
/** So many bytes a triangle takes with its corners, and one more piece. */
const FACE = 3.5;
const PIECE = 250;
const COPY = 55;

const facesOf = (bodies: readonly Body[]) =>
	bodies.reduce((sum, { index }) => sum + index.length / 3, 0);

/** Each time that a piece is there as a shape of its own: so it can be in one with others that are not turned over. */
function unfolded({ bodies, copies, fine = 1 }: Piece): Body[] {
	return copies.flatMap(({ over, by }) => {
		const turned = over[0] * over[1] * over[2] < 0;
		return bodies.map(({ position, normal, index, color }) => ({
			position: Array.from(
				position,
				(v, i) => Math.round(v) * over[i % 3]! + by[i % 3]! * fine,
			),
			normal: Array.from(normal, (v, i) => v * Math.sign(over[i % 3]!)),
			index: turned
				? index.map((_, i) => index[i - (i % 3) + 2 - (i % 3)]!)
				: index,
			color,
		}));
	});
}

/** The skin of a piece wherever it is there, in square steps. */
function skinOf({ bodies, copies, fine = 1 }: Piece) {
	const one = bodies.reduce((sum, { position, index }) => {
		const at = (i: number): V => [
			position[index[i]! * 3]!,
			position[index[i]! * 3 + 1]!,
			position[index[i]! * 3 + 2]!,
		];
		let skin = 0;
		for (let i = 0; i < index.length; i += 3)
			skin += length(cross(sub(at(i + 1), at(i)), sub(at(i + 2), at(i)))) / 2;
		return sum + skin;
	}, 0);
	return (one * copies.length) / fine ** 2;
}

/** Those that differ in nothing but their colour, and in how rough they are by no more than what is not seen. */
function alike(pieces: readonly Piece[]) {
	const skins = new Map(pieces.map((piece) => [piece, skinOf(piece)]));
	const whole = [...skins.values()].reduce((sum, it) => sum + it, 0);
	const groups: Piece[][] = [];
	const classes = Map.groupBy(
		pieces,
		({ stuff: { color, metal, thin, lit, picture, sheen }, on }, i) =>
			[metal, thin, lit, color[3], on, picture || sheen ? i : ""].join(),
	);
	for (const all of classes.values()) {
		const isBig = (piece: Piece) => skins.get(piece)! > whole * SMALL;
		const [big, small] = [all.filter(isBig), all.filter((it) => !isBig(it))];
		const own: Piece[][] = [];
		for (const piece of big.toSorted((a, b) => a.stuff.rough - b.stuff.rough)) {
			const last = own.at(-1);
			const least = last?.[0]!.stuff.rough ?? 0;
			if (last && (piece.stuff.lit || piece.stuff.rough - least <= ROUGH))
				last.push(piece);
			else own.push([piece]);
		}
		const apart = (a: Piece, b: Piece) =>
			Math.abs(a.stuff.rough - b.stuff.rough);
		for (const piece of small) {
			const near = own.toSorted(
				(a, b) => apart(a[0]!, piece) - apart(b[0]!, piece),
			)[0];
			const isTiny = skins.get(piece)! <= whole * TINY;
			if (near && (piece.stuff.lit || isTiny || apart(near[0]!, piece) <= ANY))
				near.push(piece);
			else own.push([piece]);
		}
		groups.push(...own);
	}
	return groups;
}

/** One stuff for several: white where they differ, and each corner has the rest of its colour. */
function stuffFor(pieces: readonly Piece[]): Stuff {
	const { stuff } = pieces[0]!;
	if (pieces.every((piece) => piece.stuff === stuff)) return stuff;
	const skins = pieces.map(skinOf);
	const whole = skins.reduce((sum, it) => sum + it, 0);
	const { name: _, color, ...rest } = stuff;
	return {
		...rest,
		color: [
			...[0, 1, 2].map((k) =>
				Math.max(...pieces.map((piece) => piece.stuff.color[k]!)),
			),
			color[3]!,
		],
		rough: +pieces
			.reduce((sum, { stuff }, i) => sum + (stuff.rough * skins[i]!) / whole, 0)
			.toFixed(2),
	};
}

const PLAIN: Piece["copies"] = [{ over: [1, 1, 1] as V, by: [0, 0, 0] as V }];

export function grouped(pieces: readonly Piece[]): Piece[] {
	return alike(pieces).flatMap((all) => {
		const ways = Map.groupBy(all, ({ copies }) => JSON.stringify(copies));
		const plain = JSON.stringify(PLAIN);
		// (What is there several times stays by itself only if that saves more than a piece takes.)
		for (const [way, own] of ways) {
			if (way === plain) continue;
			const more = own.reduce(
				(sum, { bodies, copies }) =>
					sum + facesOf(bodies) * (copies.length - 1) * FACE,
				0,
			);
			if (more > PIECE + COPY * own[0]!.copies.length) continue;
			ways.delete(way);
			ways.set(plain, [
				...(ways.get(plain) ?? []),
				...own.map((piece) => ({
					...piece,
					bodies: unfolded(piece),
					copies: PLAIN,
				})),
			]);
		}
		return [...ways.values()].map((own) => ({
			// (It goes by its name, if it is one part of the thing.)
			...(own.length === 1 && { name: own[0]!.name }),
			stuff: stuffFor(own),
			bodies: own.flatMap(({ bodies }) => bodies),
			copies: own[0]!.copies,
			on: own[0]!.on,
			fine: own[0]!.fine,
		}));
	});
}
