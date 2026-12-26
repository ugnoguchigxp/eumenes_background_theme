/** People who slip, slide off a chair, go over with it or fall on their face, and get up again, or who just keep their feet: in numbers alone. */
import { expect, test } from "bun:test";
import { Matrix4, Vector3 } from "three";
import { registered } from "../scripts/play/registered";
import { toppledBy } from "../src/player/fallen";
import { asked, both, placed, trunkOf } from "./acting.fixture";
import { extremes, played, things } from "./acting-two.fixture";

const who = "one";
const falls = (how: string) => ({ do: "startle", who, how });
const sits = { do: "sit", who, on: "chair" };
const stands = { do: "stand", who };
const all = {
	slip: [falls("slip")],
	prone: [falls("prone"), stands],
	totter: [falls("totter")],
	stagger: [falls("stagger")],
	flat: [falls("flat"), stands],
	slide: [sits, falls("down")],
	over: [sits, falls("flat"), stands],
};
type Kind = keyof typeof all;
const people = {
	young: { seed: 9 },
	kimono: { seed: 12, sex: -1, age: 72, wear: { top: "apronKimono" } },
	stout: asked[22]!,
	...extremes,
};
type Name = keyof typeof people;
const some = (...names: Name[]) =>
	(Object.keys(all) as Kind[]).flatMap((kind) =>
		names.map((name) => [kind, name] as const),
	);
const goes = (kind: Kind, name: Name, does: readonly object[] = all[kind]) => {
	const chair = kind === "slide" || kind === "over";
	const scene = played(
		[people[name], { seed: 3 }],
		does as unknown as Parameters<typeof played>[1],
		{ one: "square", two: "tower", ...(chair && { chair: "square" }) },
		{ floor: registered.stages["stone-square"]! },
	);
	return { ...scene, from: scene.events[chair ? 1 : 0]!.from };
};
const ENDS = both.flatMap((side) =>
	["hand", "foot", "knee", "elbow"].map((it) => `${side}_${it}`),
);

test.each(some("young", "kimono", "stout", "tall", "short", "child"))(
	"nothing of whoever falls or gets up goes into the ground: %s, %s",
	(kind, name) => {
		const { at, cast, from, moves, seconds } = goes(kind, name);
		const { made } = cast.one.dressed;
		const some = { at: made.at, of: made.of, hold: made.hold };
		const worst = { deep: 0, at: 0 };
		// (How they lie there on their back is another matter: ./wearing-lies.test.ts. This begins as they sit up from that.)
		const up = moves.get(who)!.moves.find(({ act }) => act === "rise");
		const begins =
			kind === "flat" ? up!.from + 0.4 * (up!.to - up!.from) : from;
		for (let t = begins; t < seconds; t += 1 / 12) {
			const skin = placed(cast.one, at("one", t).acted).shape(some);
			for (let i = 1; i < skin.length; i += 9)
				if (-skin[i]! > worst.deep)
					Object.assign(worst, { deep: -skin[i]!, at: t - from });
		}
		// (Flesh gives by as much, and so do clothes over it.)
		expect(worst.deep < 0.02 ? "" : worst).toBe("");
	},
);

test.each(some("young", "tall", "child"))(
	"whoever falls or gets up goes there without a leap, and is back where they stood: %s, %s",
	(kind, name) => {
		const { at, cast, from, seconds } = goes(kind, name);
		const joints = (t: number) => {
			const body = placed(cast.one, at("one", t).acted);
			return ["head", "hips", ...ENDS].map((it) => body.joint(it));
		};
		const [frame, worst] = [1 / 60, { far: 0, at: 0, joint: "" }];
		let last = joints(from);
		for (let t = from + frame; t < seconds; t += frame) {
			const now = joints(t);
			for (const [i, it] of now.entries()) {
				const far = it.distanceTo(last[i]!);
				const joint = ["head", "hips", ...ENDS][i]!;
				if (far > worst.far) Object.assign(worst, { far, at: t - from, joint });
			}
			last = now;
		}
		// (A head that comes down from as high as somebody stands goes as fast as seven metres a second.)
		expect(worst.far < 0.125 ? "" : worst).toBe("");
		const end = placed(cast.one, at("one", seconds).acted);
		// (Or as whoever has only sat there and got up, which leaves them turned a little.)
		const chair = kind === "slide" || kind === "over";
		const plain = chair ? goes(kind, name, [sits, stands]) : undefined;
		const stood = plain
			? placed(plain.cast.one, plain.at("one", plain.seconds).acted)
			: placed(cast.one, at("one", 0).acted);
		// (They breathe, and their weight goes from foot to foot.)
		for (const joint of ["head", "hips", "left_foot", "right_foot"]) {
			const off = end.joint(joint).distanceTo(stood.joint(joint));
			expect(off < 0.05 ? "" : `${joint}: ${off}`).toBe("");
		}
	},
);

test("whoever sits on the ground or lies there is seen where their head is", () => {
	for (const [kind, name] of some("young", "tall", "child")) {
		const { at, cast, scene, from, seconds } = goes(kind, name);
		const worst = { far: 0, at: 0 };
		for (let t = from; t < seconds; t += 0.1) {
			const head = placed(cast.one, at("one", t).acted).joint("head");
			const far = scene(t).around.seen("one").distanceTo(head);
			if (far > worst.far) Object.assign(worst, { far, at: t - from });
		}
		expect(worst.far < 0.3 ? "" : { kind, name, ...worst }).toBe("");
	}
});

test("whoever kneels is seen where their head is", () => {
	for (const name of ["young", "tall", "child"] as const) {
		const gesture = { do: "gesture", who, how: "kneel" };
		// (They only stand there: what is done instead of it does not count.)
		const { at, cast, scene, seconds } = goes("slip", name, [gesture]);
		let worst = 0;
		for (let t = 0; t < seconds; t += 0.1) {
			const head = placed(cast.one, at("one", t).acted).joint("head");
			worst = Math.max(worst, scene(t).around.seen("one").distanceTo(head));
		}
		expect(worst < 0.3 ? "" : `${name}: ${worst}`).toBe("");
	}
});

test("whoever falls on their face, or over with a chair, turns it to nobody whom they looked at", () => {
	for (const kind of ["prone", "over"] as const) {
		const falls = all[kind].slice(0, -1);
		const face = (first: readonly object[]) => {
			const { at, events } = goes(kind, "young", [...first, ...falls]);
			const { from } = events.at(-1)!;
			const { bones } = at("one", from + 1.4).acted;
			return new Vector3(0, 0, 1).applyQuaternion(bones.turn("head"));
		};
		const looks = { do: "look", who, at: "two" };
		expect(face([looks]).distanceTo(face([]))).toBeLessThan(0.05);
	}
});

test("a chair that goes over lies on the ground with its back, and whoever sat on it on that", () => {
	const { chair } = things;
	const corners = () => {
		const out: Vector3[] = [];
		chair.object.updateMatrixWorld(true);
		chair.object.traverse((it) => {
			const { position } =
				(it as { geometry?: { attributes: Record<string, any> } }).geometry
					?.attributes ?? {};
			for (let i = 0; i < (position?.count ?? 0); i++)
				out.push(new Vector3().fromBufferAttribute(position, i));
		});
		return out;
	};
	const middle = new Matrix4().makeTranslation(0, chair.lies, 0);
	const heights = (over: number) =>
		corners().map(
			(it) => it.applyMatrix4(toppledBy(chair, over)).applyMatrix4(middle).y,
		);
	for (const over of [0, 0.3, 0.6, 0.8, 1]) {
		const least = Math.min(...heights(over));
		expect(Math.abs(least)).toBeLessThan(0.02);
	}
	expect(Math.max(...heights(1))).toBeLessThan(0.55);
	const { at, cast, scene, from } = goes("over", "young");
	const { all: now, thing } = scene(from + 1.5) as ReturnType<typeof scene> & {
		thing?: unknown;
	};
	expect(thing).toBeUndefined();
	expect(now.things.get("chair")).toMatchObject({ over: 1 });
	const body = placed(cast.one, at("one", from + 1.5).acted);
	const back = body.shape(trunkOf(cast.one));
	const low = Math.min(...back.filter((_, i) => i % 3 === 1));
	expect(low).toBeGreaterThan(-0.02);
	expect(low).toBeLessThan(0.05);
});
