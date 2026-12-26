/**
 * Somebody who fights or wrestles. They are not told gestures, as whoever acts in the theatre is: hips, back, head, feet, hands and
 * face each go from key to key by themselves, so that a blow begins in the hips and comes to the fist last.
 */
import {
	Euler,
	Matrix4,
	Mesh,
	Quaternion,
	SkinnedMesh,
	Vector3,
	type Material,
	type Object3D,
} from "three";
import { arm } from "../../scripts/play/acting/arms";
import { bulkOf } from "../../scripts/play/acting/bulk";
import { type Built, builtOf } from "../../scripts/play/acting/built";
import { facing, shapes } from "../../scripts/play/acting/faces";
import { covered, lowest } from "../../scripts/play/acting/keys";
import {
	actor,
	type Asked,
	dresser,
	maker,
	type Model,
	pictures,
	settled,
	type Side,
	sides,
	skinOf,
} from "../../scripts/play/acting/people";
import {
	about,
	all,
	Bones,
	clamp,
	eased,
	frame,
	inverse,
	most,
	within,
	X,
	Y,
	Z,
} from "../../scripts/play/acting/turns";
import type { Standing } from "../../src/player";
import { ankled, clenched, fistOf, wristed } from "./joints";
import { type Keyed, sampled } from "./tracks";

export type V = readonly [number, number, number];

/** Where all of somebody's bones are, in their own frame, and where that is on the stage. */
export type Posed = { bones: Bones; root: Matrix4 };
/** The two of them at one second, as far as they are put together by then. */
export type Now = { own: Posed; other: Posed };
/** A place on the stage that is known only once somebody else stands there. */
export type Place = (now: Now) => Vector3;
export type Foot = {
	/** Where the ball of it is: metres ahead on the line that they fight along, and to their own left. Or a place, whatever `up` is. */
	at: readonly [ahead: number, left: number] | Place;
	/** Metres that it is off the ground, and degrees: the toes to their own left, the heel up, the sole to the inside. */
	up?: number;
	yaw?: number;
	heel?: number;
	roll?: number;
	/** How far it goes by its shin and not by the ground, 0 to 1; and degrees that its toes are let down then, or drawn up. */
	loose?: number;
	bend?: number;

	/** Which way the knee goes, from the hips: outwards, up, ahead. */
	knee?: V;
};
export type Hand = {
	/** From the shoulder of its side, as the breast is turned: outwards, up and ahead, in arm's lengths. Or a place. */
	at: V | Place;
	/** Which way the palm looks, and the fingers point: outwards, up, ahead; as the breast is turned too. Or a way on the stage. */
	into: V | Place;
	along: V | Place;
	/** Degrees that the elbow goes off to the side, 0 being behind them; and how far down it goes with that. */
	aside?: number;
	low?: number;
	/** 0 is an open hand, 3.4 a fist. */
	curl?: number;
	/** Degrees that the shoulder goes forward with it. */
	push?: number;
	/** How much the fingers point on from the shoulder instead, 0 to 1: a wrist behind a blow is straight. */
	thrust?: number;
	/** How far it only hangs from the forearm, 0 to 1, wherever `into` and `along` are. */
	limp?: number;
};
export type Face = {
	angry?: number;
	hurt?: number;
	gasps?: number;
	shut?: number;
};
export type Moves = {
	/** Metres ahead on the line and to their own left, and lower than they stand. Or a place: of `own` only how the trunk is turned is known by then. */
	hips?: V | Place;
	/** Degrees that the hips are turned to their own left, bent forward, and over to their own right. */
	turn?: V;
	/** The same of the breast against the hips. */
	chest?: V;
	/** The same of the head against the breast; and how much it looks at the other instead, 0 to 1. */
	head?: readonly [number, number, number, number];
	left?: Foot;
	right?: Foot;
	leftHand?: Hand;
	rightHand?: Hand;
	face?: Face;
	/** How far they lie on the ground, 0 to 1; and how much they bob on their toes. */
	lies?: number;
	bobs?: number;
};
type Part = keyof Moves;
/** Seconds that a part is later than the key says. */
export type Late = Partial<Record<Part, number>>;
export type Tracks = { [K in Part]-?: Keyed<NonNullable<Moves[K]>>[] };

export const parts = [
	"hips",
	"turn",
	"chest",
	"head",
	"left",
	"right",
	"leftHand",
	"rightHand",
	"face",
	"lies",
	"bobs",
] as const satisfies readonly Part[];

/** Metres over the ground at which the middle of a palm lies on it. */
const FLOOR = 0.035;

/** Which way they look along the line: the one stands on the left and looks to +x. */
export type Way = 1 | -1;

/** Degrees that the toes of a foot are let down which only hangs there. */
const HANGS = 38;
/** What of a foot makes its numbers. `found`: where on the line a place is, and how high. */
const footed = (
	{
		at,
		up = 0,
		yaw = 0,
		heel = 0,
		roll = 0,
		loose = 0,
		bend = HANGS,
		knee = [0.12, 0, 1],
	}: Foot,
	found: (place: Place) => V,
) => [
	...(typeof at === "function" ? found(at) : [...at, up]),
	yaw,
	heel,
	roll,
	loose,
	...knee,
	bend,
];
const faced = ({ angry = 0, hurt = 0, gasps = 0, shut = 0 }: Face) => [
	angry,
	hurt,
	gasps,
	shut,
];

export type Body = ReturnType<ReturnType<typeof bodied>["begun"]>;

/** What of their skin bears whoever lies: not their arms and head, which are laid down only after that, nor their shins and feet. */
function borne({ rig, skin }: Built): Built["skin"] {
	const kept = Array.from({ length: skin.at.length / 3 }, (_, v) => v).filter(
		(v) =>
			skin.hold
				.subarray(v * 4, v * 4 + 4)
				.every(
					(held, k) =>
						held < 26 ||
						!/_(arm|elbow|knee|foot|toe)|head/.test(
							rig.names[skin.of[v * 4 + k]!]!,
						),
				),
	);
	const of = (from: Float32Array | Uint8Array, size: number) =>
		kept.flatMap((v) => [...from.subarray(v * size, v * size + size)]);
	return {
		at: Float32Array.from(of(skin.at, 3)),
		of: Uint8Array.from(of(skin.of, 4)),
		hold: Uint8Array.from(of(skin.hold, 4)),
	};
}

/** What else somebody's trunk goes by. */
export type Goes = {
	/** How whoever bears them, or takes their legs, stands at a second. */
	other?: (second: number) => Posed;
	/** How far the hips are from where the keys have them, on the stage; and those of the other. */
	shift?: (second: number) => Vector3;
	otherShift?: (second: number) => Vector3;
};
/** Where all of somebody's bones are at a second of the fight. */
export function bodied(
	built: Built,
	tracks: Tracks,
	way: Way,
	{ other, shift, otherShift }: Goes = {},
) {
	const idle = built.idle.at(0);
	const stands = new Bones(built, idle);
	const high = stands.at("hips").y;
	const lying = { ...built, skin: borne(built) };
	const yaw = (way * Math.PI) / 2;
	const facing = new Quaternion().setFromAxisAngle(Y, yaw);
	/** From the line to the stage. */
	const onStage = (ahead: number, left: number, up = 0) =>
		new Vector3(way * ahead, up, -way * left);
	/** And back: how far ahead and to the left a place is. */
	const onLine = (place: Vector3): V => [
		way * place.x,
		-way * place.z,
		place.y,
	];
	/** What is known while the trunk is put together. (Only a place that asks for the other needs somebody to be there.) */
	const during = (own: Posed, second: number): Now => ({
		own,
		get other() {
			if (!other) throw new RangeError("nobody is there to go by");
			return other(second);
		},
	});
	const legs = Object.fromEntries(
		sides.map(({ side }) => {
			const [a, b, c] = ["leg", "knee", "foot"].map((name) =>
				stands.rest(`${side}_${name}`),
			) as [Vector3, Vector3, Vector3];
			return [side, { a, b, c, thigh: a.distanceTo(b), shin: b.distanceTo(c) }];
		}),
	) as Record<
		Side,
		{ a: Vector3; b: Vector3; c: Vector3; thigh: number; shin: number }
	>;

	/** Hips, back and legs: what does not go by the other. */
	function trunk(second: number) {
		const [round, fore, lean] = sampled(tracks.turn, second, (it) => it) as [
			number,
			number,
			number,
		];
		const [twist, bend, side] = sampled(tracks.chest, second, (it) => it) as [
			number,
			number,
			number,
		];
		const lies = sampled(tracks.lies, second, (it) => [it])[0]!;
		const bobs = sampled(tracks.bobs, second, (it) => [it])[0]!;
		const bones = new Bones(built, idle);
		const bob = bobs * Math.sin(2 * Math.PI * 1.75 * second);
		/** The longer they fight, the more it heaves them. */
		const breath = Math.sin(2 * Math.PI * 0.75 * second);
		const heaves = (1 + 2 * eased(second, 1, 6)) * (1 - lies) * breath;
		/** Whose back is on the ground, only their breast goes up and down: what bends below it bends back above it. */
		const swells = 2.4 * eased(lies, 0.9, 1) * breath;
		bones.turns.set(
			"hips",
			all(about(Y, round), about(X, fore), about(Z, lean)),
		);
		for (const [name, own] of [
			["spine_1", swells],
			["spine_2", 0],
			["spine_3", -1.6 * swells],
		] as const)
			bones.turns.set(
				name,
				all(
					about(Y, twist / 3),
					about(X, (bend + heaves) / 3 + own),
					about(Z, side / 3),
				),
			);
		const [x, l, sinks] = sampled(tracks.hips, second, (it) => {
			if (typeof it !== "function") return it;
			const own = {
				bones,
				root: new Matrix4().makeRotationFromQuaternion(facing),
			};
			// (Both are moved together: here it is where they would be without that.)
			const place = it(during(own, second));
			if (otherShift) place.sub(otherShift(second));
			const [x, l, up] = onLine(place);
			return [x, l, high + built.lift - up];
		}) as [number, number, number];
		const moved = shift ? onLine(shift(second)) : ([0, 0, 0] as const);
		const [ahead, left, drop] = [x + moved[0], l + moved[1], sinks - moved[2]];
		const root = new Matrix4().compose(
			onStage(ahead, left, built.lift),
			facing,
			new Vector3(1, 1, 1),
		);
		const back = root.clone().invert();
		bones.hips
			.set(0, high - drop + 0.014 * bob, 0.008 * bob)
			.sub(bones.rest("hips"));
		const feet = sides.map(({ side, g }) => {
			const [x, l, up, out, heel, roll, loose, kx, ky, kz, bend] = sampled(
				tracks[side],
				second,
				(it) =>
					footed(it, (place) => {
						const { high, ball } = built.feet[side];
						const now = during({ bones, root }, second);
						const [ahead, left, up] = onLine(place(now));
						return [ahead, left, Math.max(0, up - high - ball.y)];
					}),
			) as [
				number,
				number,
				number,
				number,
				number,
				number,
				number,
				number,
				number,
				number,
				number,
			];
			const own = built.feet[side];
			const turn = all(about(Y, out), about(X, heel), about(Z, roll));
			// (Its ball stays where it is, whatever the heel does.)
			const ball = onStage(x, l)
				.applyMatrix4(back)
				.setY(own.high - built.lift + own.ball.y + up);
			return { side, g, ball, turn, up, loose, bend, knee: [kx, ky, kz] };
		});
		/** Where an ankle is whose foot is turned so on its ball. */
		const over = (side: Side, ball: Vector3, turn: Quaternion) =>
			ball.clone().sub(built.feet[side].ball.clone().applyQuaternion(turn));
		function legged() {
			for (const { side, g, ball, turn, up, loose, bend, knee } of feet) {
				const { a, b, c, thigh, shin } = legs[side];
				const from = bones.at(`${side}_leg`);
				const hips = bones.turn("hips");
				const grounded = (1 - loose) * (1 - eased(up, 0.02, 0.2));
				const toes = Z.clone().applyQuaternion(turn).setY(0);
				// (The knee of a leg that stands is over its toes; of one that is laid out along them it is over the foot.)
				const laid = eased(
					over(side, ball, turn).sub(from).normalize().dot(toes),
					0.6,
					0.9,
				);
				const pole = new Vector3(g * knee[0]!, knee[1], knee[2])
					.normalize()
					.applyQuaternion(hips)
					.addScaledVector(toes, 2.2 * grounded * (1 - laid))
					.addScaledVector(Y, 2.2 * grounded * laid);
				const rest = X.clone().applyQuaternion(about(Y, g * 6));
				const basis = (down: Vector3, aside: Vector3) => {
					const y = down.clone().negate().normalize();
					const x = aside.clone().addScaledVector(y, -aside.dot(y)).normalize();
					return frame(x, y, new Vector3().crossVectors(x, y));
				};
				// The foot goes by its shin, and that by where the foot leaves the ankle: they settle in a few rounds.
				let foot = turn;
				for (let i = 0; i < 5; i++) {
					const way = over(side, ball, foot).sub(from);
					const far = clamp(way.length(), (thigh + shin) * 0.26, thigh + shin);
					way.normalize();
					const across = new Vector3().crossVectors(pole, way).normalize();
					const front = new Vector3().crossVectors(way, across).normalize();
					const cos = clamp(
						(thigh ** 2 + far ** 2 - shin ** 2) / (2 * thigh * far),
						-1,
						1,
					);
					const at = way
						.clone()
						.multiplyScalar(cos * thigh)
						.addScaledVector(front, Math.sqrt(1 - cos * cos) * thigh);
					const end = way.clone().multiplyScalar(far);
					bones.face(
						`${side}_leg`,
						basis(at, across).multiply(inverse(basis(b.clone().sub(a), rest))),
					);
					const lower = basis(end.sub(at), across).multiply(
						inverse(basis(c.clone().sub(b), rest)),
					);
					bones.face(`${side}_knee`, lower);
					foot = lower
						.clone()
						.multiply(
							ankled(
								c.clone().sub(b),
								inverse(lower).multiply(turn).slerp(about(X, bend), loose),
							),
						);
				}
				bones.face(`${side}_foot`, foot);
				const heel = Math.asin(
					clamp(-Z.clone().applyQuaternion(foot).y, -1, 1),
				);
				bones.turns.set(
					`${side}_toe_base`,
					about(X, -clamp((heel * 180) / Math.PI, 0, 55) * grounded),
				);
			}
		}
		// The hips come down as far as the feet that stand are reached.
		const short = feet.map(({ side, ball, turn, up, loose }) => {
			if (up > 0.06 || loose > 0.5) return -1;
			const ankle = over(side, ball, turn);
			const from = bones.at(`${side}_leg`);
			const flat = Math.hypot(ankle.x - from.x, ankle.z - from.z);
			return (
				from.y -
				ankle.y -
				Math.sqrt(Math.max(0, (built.leg * 0.995) ** 2 - flat ** 2))
			);
		}) as [number, number];
		bones.hips.y -= most(0, most(...short, 0.004), 0.004) - 0.002;
		legged();
		const down = lies * eased(drop, 0.35, 0.6);
		if (drop > 0.2 || Math.abs(fore) > 30)
			for (let i = 0; i < 3; i++) {
				const low = lowest(bones, lying, () => -built.lift) + 0.006;
				if (low > 0 && !down) break;
				bones.hips.y -= low < 0 ? low : low * down;
				legged();
			}
		covered(bones);
		return { bones, root, back };
	}

	const known = new Map<number, ReturnType<typeof trunk>>();
	function own(second: number) {
		const made = known.get(second) ?? trunk(second);
		known.set(second, made);
		if (known.size > 64) known.delete(known.keys().next().value!);
		return made;
	}

	/** Where about their head is as the other sees it: that goes by the breast alone, or each would wait for the other. */
	function faceAt(second: number) {
		const { bones, root } = own(second);
		return bones
			.carried("spine_3", bones.rest("head").add(new Vector3(0, 0.08, 0.04)))
			.applyMatrix4(root);
	}

	/** The head, and the eyes in it. */
	function headed(second: number, other: Vector3) {
		const { bones: trunk, root, back } = own(second);
		const bones = new Bones(built, trunk.stance());
		const [round, nod, tilt, looks] = sampled(
			tracks.head,
			second,
			(it) => it,
		) as [number, number, number, number];
		const at = other.clone().applyMatrix4(back);
		const breast = bones.turn("spine_3");
		const loose = all(about(Y, round), about(X, nod), about(Z, tilt));
		const way = at.clone().sub(bones.at("head"));
		const seen = all(
			about(Y, (Math.atan2(way.x, way.z) * 180) / Math.PI),
			about(X, (Math.atan2(-way.y, Math.hypot(way.x, way.z)) * 180) / Math.PI),
			loose,
		);
		const wanted = breast.clone().multiply(loose).slerp(seen, clamp(looks));
		const { x, y, z } = new Euler().setFromQuaternion(
			inverse(breast).multiply(wanted),
			"YXZ",
		);
		const DEG = 180 / Math.PI;
		const limited = (angle: number, end: number) =>
			within(angle * DEG, end) / DEG;
		const turn = new Quaternion().setFromEuler(
			new Euler(limited(x, 58), limited(y, 82), limited(z, 44), "YXZ"),
		);
		const neck = new Quaternion().slerp(turn, 0.45);
		bones.turns.set("neck", neck);
		bones.turns.set("head", inverse(neck).multiply(turn));
		const up = inverse(bones.turn("head"));
		for (const [i, { side }] of sides.entries()) {
			const to = at
				.clone()
				.sub(bones.at(`${side}_eye`))
				.applyQuaternion(up);
			const aside = within(Math.atan2(to.x, to.z) * DEG, 30) / DEG;
			const down =
				within(Math.atan2(-to.y, Math.hypot(to.x, to.z)) * DEG, 22) / DEG;
			bones.turns.set(
				`${side}_eye`,
				new Quaternion().setFromUnitVectors(
					built.sight[i]!,
					new Vector3(
						Math.sin(aside * looks) * Math.cos(down * looks),
						-Math.sin(down * looks),
						Math.cos(aside * looks) * Math.cos(down * looks),
					),
				),
			);
		}
		return { bones, root, back };
	}

	/** One arm; says how many metres its palm is from where it was to be. */
	function armed(
		{ own, other }: Now,
		back: Matrix4,
		side: Side,
		g: 1 | -1,
		second: number,
	) {
		const { bones } = own;
		const track = tracks[`${side}Hand`];
		const push = sampled(track, second, ({ push = 0 }) => [push])[0]!;
		bones.turns.set(`${side}_shoulder`, about(Y, -g * push));
		const breast = bones.turn("spine_3");
		const from = bones.at("spine_3");
		const un = inverse(breast);
		/** All of an arm is put together as the breast sees it. */
		const seen = {
			rest: (name: string) => bones.rest(name),
			own: (name: string) => bones.own(name),
			turn: (name: string) => un.clone().multiply(bones.turn(name)),
			at: (name: string) => bones.at(name).sub(from).applyQuaternion(un),
		} as unknown as Bones;
		const shoulder = seen.at(`${side}_arm`);
		const off = inverse(new Quaternion().setFromRotationMatrix(own.root));
		const pointed = (way: V | Place): V => {
			if (typeof way !== "function") return way;
			const { x, y, z } = way({ own, other })
				.applyQuaternion(off)
				.applyQuaternion(un);
			return [g * x, y, z];
		};
		const numbers = sampled(
			track,
			second,
			({
				at,
				into,
				along,
				aside = 30,
				low = 1,
				curl = 3.4,
				thrust = 0,
				limp = 0,
			}) => {
				const palm =
					typeof at === "function"
						? at({ own, other })
								.applyMatrix4(back)
								.sub(from)
								.applyQuaternion(un)
								.sub(shoulder)
						: new Vector3(g * at[0], at[1], at[2]).multiplyScalar(built.arm);
				// (Which way the elbow goes is said across the arm: so it goes round with it from one key to the next.)
				const elbow = new Vector3(
					g * Math.sin((aside * Math.PI) / 180),
					-low,
					-Math.cos((aside * Math.PI) / 180),
				);
				const line = palm.clone().normalize();
				elbow.addScaledVector(line, -elbow.dot(line)).normalize();
				return [
					...palm.toArray(),
					...pointed(into),
					...pointed(along),
					...elbow.toArray(),
					curl,
					thrust,
					limp,
				];
			},
		);
		const vector = (i: number) =>
			new Vector3(g * numbers[i]!, numbers[i + 1], numbers[i + 2]).normalize();
		const palm = new Vector3(
			...(numbers.slice(0, 3) as [number, number, number]),
		)
			.add(shoulder)
			.applyQuaternion(breast)
			.add(from);
		// (No hand goes into the ground.)
		palm.y = Math.max(palm.y, FLOOR - built.lift);
		palm.sub(from).applyQuaternion(un);
		const along = vector(6)
			.lerp(palm.clone().sub(shoulder).normalize(), clamp(numbers[13]!))
			.normalize();
		const [ex, ey, ez, curl] = numbers.slice(9, 13) as [
			number,
			number,
			number,
			number,
		];
		const flat = Math.max(1e-3, Math.hypot(ex, ez));
		const aside = (Math.atan2(g * ex, -ez) * 180) / Math.PI;
		const low = -ey / flat;
		const { fingers, faces, palm: heart } = built.hands[side];
		const closed = fistOf(curl);
		const touch = { palm, into: vector(3), along };
		// The hand goes by its forearm, and that by where the hand leaves the wrist: they settle in a few rounds.
		for (let i = 0; i < 6; i++) {
			const { turns } = arm(seen, built, side, touch, {
				aside,
				low,
				curl,
				along: touch.along,
				firm: 1,
			});
			for (const [name, turn] of turns) bones.turns.set(name, turn);
			const hand = seen
				.turn(`${side}_elbow`)
				.multiply(
					wristed(
						bones,
						built,
						side,
						bones.own(`${side}_hand`),
						closed,
						clamp(numbers[14]!),
					),
				);
			touch.into = faces.clone().applyQuaternion(hand);
			touch.along = fingers.clone().applyQuaternion(hand);
		}
		clenched(bones, built, side, closed);
		return seen
			.at(`${side}_hand`)
			.add(heart.clone().applyQuaternion(seen.turn(`${side}_hand`)))
			.distanceTo(palm);
	}

	return {
		built,
		onStage,
		faceAt,
		/** A place of their own shape as it is at a second, before anything has touched them: a head goes by who is looked at. */
		mark(second: number, other: Vector3, bone: string, place: V) {
			const { bones, root } = headed(second, other);
			return bones.carried(bone, new Vector3(...place)).applyMatrix4(root);
		},
		rest: (name: string) => stands.rest(name),
		trunk: (second: number): Posed => own(second),
		/**
		 * All of them but for the arms, which are done one after the other: a hand that holds the other's sleeve is where that
		 * arm is by then.
		 */
		begun(second: number, other: Vector3) {
			const { bones, root, back } = headed(second, other);
			const face = sampled(tracks.face, second, faced) as [
				number,
				number,
				number,
				number,
			];
			const misses = { left: 0, right: 0 };
			return {
				bones,
				root,
				face,
				misses,
				arm(side: Side, other: Posed) {
					const g = side === "left" ? 1 : -1;
					const now = { own: { bones, root }, other };
					misses[side] = armed(now, back, side, g, second);
				},
			};
		},
	};
}

/** Somebody who is seen: `body` is made with what they are to do. */
export function castFighters(model: Model) {
	const { rig, dress, shut } = dresser(model);
	const arts = pictures();
	const make = maker(model);
	return (asked: Asked) => {
		const person = settled(asked);
		const dressed = dress(person);
		const built = builtOf(rig, dressed);
		const one = actor(model, rig, arts);
		one.show(dressed, shut(person));
		const face = facing(one, person, dressed.made.at, shapes(make, person));
		const { skin, warmth } = person.look;
		const bulk = bulkOf(one.group, rig, dressed, skinOf(skin, warmth));
		const object: Object3D = one.group;
		return {
			object,
			built,
			stand(
				{ bones, root, face: looks }: Pick<Body, "bones" | "root" | "face">,
				shaken?: Vector3,
			) {
				root.decompose(object.position, object.quaternion, object.scale);
				if (shaken) object.position.add(shaken);
				one.stand(bones.stance());
				const [angry, hurt, gasps, closed] = looks;
				// (In the order in which ../../scripts/play/acting/faces.ts has the moods, and after them the two mouths.)
				face(clamp(closed), [
					0,
					0,
					0.55 * gasps,
					angry,
					hurt,
					0,
					0,
					0,
					0.6 * gasps,
					0,
				]);
			},
			standing: (): Standing => ({
				object,
				bulks: bulk.bulks(),
				head: bulk.head(),
			}),
			dispose() {
				object.traverse((it) => {
					if (!(it instanceof Mesh)) return;
					if (it instanceof SkinnedMesh) it.skeleton.dispose();
					it.geometry.dispose();
					for (const m of [it.material].flat() as Material[]) m.dispose();
				});
			},
		};
	};
}
