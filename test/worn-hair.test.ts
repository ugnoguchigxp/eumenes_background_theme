/** A comb in the hair of many people: it is seen, it holds on to them, and it hides nothing of their faces. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { castOf } from "../scripts/play/acting/index";
import { dresser } from "../scripts/people/dress";
import { headReader } from "../scripts/people/hair-head";
import { readModel } from "../scripts/people/model";
import { pins } from "../scripts/people/worn-hair";
import { models } from "../src/props/modelled/plans";
import { above } from "./wearing.fixture";
import { pairs } from "./acting-two.fixture";

const file = `${import.meta.dir}/../scripts/people/people.bin`;
const model = readModel(await Bun.file(file).bytes());
const { rig, dress } = dresser(model);
const [reader, pin] = [headReader(model, rig), pins(model, rig)];

test("whatever hair they have, a comb stands out of it, over the brow, with its teeth inside", () => {
	const [x, y, z] = models.comb.size.map((it) => it / 2) as [
		number,
		number,
		number,
	];
	// Its outline: from one end to the other, along the back and along the teeth.
	const flat = Float32Array.from(
		[-1, -0.5, 0, 0.5, 1].flatMap((i) =>
			[-1, 0, 1].flatMap((j) => [-1, 1].flatMap((k) => [i * x, j * y, k * z])),
		),
	);
	const hidden: [string, number][] = [];
	const loose: [string, number][] = [];
	const before: [string, number][] = [];
	for (const [i, who] of pairs.flat().entries()) {
		const dressed = dress(castOf(who));
		const skull = reader(dressed.made, dressed.clothes);
		const { at } = pin(dressed, flat);
		const middle = new Vector3(...skull.c);
		const seen = (all: Float32Array) =>
			Array.from({ length: all.length / 3 }, (_, v) =>
				new Vector3().fromArray(all, v * 3).sub(middle),
			);
		const sewn = new Set(dressed.clothes.map(({ name }) => name));
		const hair = dressed.pieces
			.filter(({ name }) => !sewn.has(name))
			.flatMap(({ at }) => seen(at));
		/** Metres that a place is out of the hair, and of the skin where there is none. */
		const out = (place: Vector3) => {
			const [a, b, c] = place.clone().normalize().toArray();
			const near = hair.filter((it) => it.angleTo(place) < 0.12);
			const far = Math.max(
				skull.radius([a, b, c]),
				...near.map((it) => it.length()),
			);
			return place.length() - far;
		};
		const off = seen(at).map(out);
		hidden.push([`${i}`, 0.01 - Math.max(...off)]);
		loose.push([`${i}`, Math.min(...off)]);
		const low = Math.min(...at.filter((_, k) => k % 3 === 1));
		before.push([`${i}`, skull.brow - low]);
	}
	expect(above(0, hidden)).toEqual([]);
	expect(above(-0.005, loose)).toEqual([]);
	expect(above(0, before)).toEqual([]);
});
