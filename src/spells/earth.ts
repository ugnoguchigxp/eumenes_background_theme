import {
	Color,
	Group,
	Matrix4,
	Mesh,
	MeshLambertMaterial,
	Vector3,
} from "three";
import { rock, rockForms } from "../algorithms/rock";
import { add, clamp, mix, smooth, type V } from "../algorithms/vector";
import { LOW, lowGlsl } from "./kit/dust";
import { spell } from "./kit/spell";
import { geometryOf, standing } from "./kit/tools";
import { plans } from "./plans";

/** The stones' colours where they are broken, and at their foot; as a page writes them. */
const stones = {
	basalt: [
		[0.45, 0.43, 0.42],
		[0.29, 0.28, 0.28],
	],
	granite: [
		[0.62, 0.59, 0.56],
		[0.43, 0.41, 0.39],
	],
	sandstone: [
		[0.63, 0.54, 0.43],
		[0.45, 0.38, 0.31],
	],
} as const satisfies Record<string, readonly [V, V]>;
/** So many run along the ground, and so many close round what they come to. */
const RUN = 6;
const ROUND = 9;
/** So many go round the hand before that, and how far the spell has flown when they are down. */
const STONES = 7;
const DARTS = 0.25;
/** Seconds that one takes to break out, and when they go down again. */
const OUT = 0.13;
const DOWN = [1.75, 2.18] as const;
/** How much higher a rock is stood than it lies. */
const HIGH = 1.7;

export const earth = spell(plans.earth, (tools) => {
	const { asked, size, from, to, held, way, foot, sky, seed, chance } = tools;
	const { ground, solid } = tools;
	/** All of them are put where they are on the stage. */
	const rocks = new Group();
	rocks.position.set(-foot[0], -foot[1], -foot[2]);
	solid.add(rocks);
	const material = new MeshLambertMaterial({ vertexColors: true });
	tools.keep(material);
	const [top, low] = stones[asked.stone].map(([r, g, b]) =>
		new Color().setRGB(r, g, b, "srgb"),
	) as [Color, Color];
	const colour = new Color();
	const flight = Math.hypot(to[0] - from[0], to[2] - from[2]);
	/** A rock about a metre across, that somebody has yet to put somewhere. */
	const cut = (k: number) => {
		const { position, normal, index } = rock(
			{ ...rockForms[asked.stone], metres: 1 },
			seed * 32 + k,
		);
		const colours: number[] = [];
		for (let i = 1; i < position.length; i += 3) {
			colour.copy(low).lerp(top, clamp(position[i]! / 0.5));
			colours.push(...colour.toArray());
		}
		const shape = geometryOf([...position], [...index], {
			normal: [3, [...normal]],
			color: [3, colours],
		});
		const mesh = new Mesh(shape, material);
		mesh.castShadow = mesh.receiveShadow = true;
		mesh.matrixAutoUpdate = false;
		rocks.add(mesh);
		tools.keep(shape);
		return mesh;
	};

	// While it gathers, stones rise from the ground and go round the hand; let go, they dart down before it.
	const [under, before] = [
		ground(from[0], from[2]),
		add(from, [way[0] * 0.5, 0, way[2] * 0.5]),
	];
	for (let k = 0; k < STONES; k++) {
		const mesh = cut(RUN + ROUND + k);
		const wide = size * (0.05 + 0.045 * chance());
		const [turn, high] = [(k / STONES) * Math.PI * 2, chance() - 0.5];
		tools.each(({ second, gather, fly, after, at }) => {
			const up = smooth(0.05 * k, 0.55 + 0.05 * k, gather);
			const goes = clamp(fly / DARTS);
			mesh.visible = up > 0 && goes < 1 && after <= 0;
			const round = turn + second * 3.2;
			const r = mix(0.42, 0.24, up) * size;
			const y = at[1] + (0.24 * high + 0.03 * Math.sin(second * 4 + k)) * size;
			const [x, z] = [at[0] + Math.cos(round) * r, at[2] + Math.sin(round) * r];
			mesh.matrix
				.makeRotationY(second * (2 + high))
				.multiply(new Matrix4().makeRotationX(turn + second))
				.scale(new Vector3(wide, wide, wide))
				.setPosition(
					mix(x, before[0], goes),
					mix(mix(under, y, up), ground(before[0], before[2]), goes ** 2),
					mix(z, before[2], goes),
				);
			mesh.matrixWorldNeedsUpdate = true;
		});
	}
	for (let k = 0; k < RUN + ROUND && !held; k++) {
		const last = k >= RUN;
		const on = last ? 1 : 0.18 + (0.72 * k) / RUN;
		const turn = (k - RUN) * ((2 * Math.PI) / ROUND) + 0.35;
		const aside = last ? 0 : (chance() - 0.5) * 0.28 * size;
		const x =
			mix(from[0], to[0], on) + (last ? Math.cos(turn) * 0.62 * size : 0);
		const z =
			mix(from[2], to[2], on) +
			(last ? Math.sin(turn) * 0.5 * size : 0) +
			aside;
		// (Nearer than that they would come up under the feet of whoever casts it.)
		if (!last && flight * on < 0.35) continue;
		const mesh = cut(k);
		const wide =
			size * (last ? 0.29 + 0.17 * chance() : 0.15 + (0.1 * k) / RUN);
		// Those that run lean the way they go, and the last ones over to the middle.
		const lean = last
			? [-Math.sin(turn) * 0.35, Math.cos(turn) * 0.35]
			: [
					(0.35 * (to[2] - from[2])) / (flight || 1),
					(-0.35 * (to[0] - from[0])) / (flight || 1),
				];
		const stood = new Matrix4()
			.makeRotationX(lean[0]!)
			.multiply(new Matrix4().makeRotationZ(lean[1]!))
			.multiply(new Matrix4().makeRotationY(chance() * 6))
			.scale(new Vector3(0.95 * wide, HIGH * wide, 0.95 * wide));
		const y = ground(x, z);
		const late = last ? 0.02 + 0.03 * (k - RUN) : 0;
		tools.each(({ fly, after }) => {
			// (They go along the ground as fast as it flies.)
			const since = last
				? after - late
				: after > 0
					? 1
					: ((fly - on) * flight) / plans.earth.speed;
			const out = 1 - (1 - clamp(since / OUT)) ** 3;
			const down = smooth(...DOWN, after);
			mesh.visible = out > 0 && down < 1;
			mesh.matrix
				.makeTranslation(x, y - wide * HIGH * (0.8 * (1 - out) + 0.8 * down), z)
				.multiply(stood);
			mesh.matrixWorldNeedsUpdate = true;
		});
	}
	const dust: V = [0.66 * sky[0], 0.61 * sky[1], 0.54 * sky[2]];
	tools.bits({
		many: 90,
		since: ({ after }) => after,
		from: [foot[0], foot[1] + 0.1, foot[2]],
		spread: 0.3 * size,
		aside: 2.2 * size,
		up: 3.4 * size,
		falls: 9.8,
		wide: 0.022,
		lasts: 1.2,
		colour: dust,
	});
	tools.cloud(
		lowGlsl(dust, 3.2, 1.4, [1.2, 2.1]),
		24,
		({ after }) =>
			after > 0 ? standing(foot, 1.5 * size, 1.4 * size) : undefined,
		LOW,
	);
});
