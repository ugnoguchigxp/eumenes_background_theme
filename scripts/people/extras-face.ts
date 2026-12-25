/** Glasses that sit on this face, and earrings that hang from these ears. */
import { Vector3 } from "three";
import { lensArt, shadeArt, swatch } from "./extras-art";
import { type Bind, builder, lerp, type Point } from "./extras-mesh";
import type { Model } from "./model";
import type { Made } from "./person";
import type { Piece } from "./piece";
import type { Rig } from "./rig";

/** Half width and half height of a lens in metres, and how square it is: 2 is round. */
const lenses: Record<string, [a: number, b: number, square: number]> = {
	round: [0.0232, 0.0226, 2],
	rimlessRound: [0.0225, 0.022, 2],
	square: [0.026, 0.0195, 3.4],
	thinSquare: [0.0255, 0.0175, 3.6],
	half: [0.0252, 0.0165, 3.2],
	sunglasses: [0.028, 0.0215, 2.7],
};

/** Every corner of the head, and the bone that holds what sits on it. */
const corners = (model: Model) =>
	Array.from({ length: model.head }, (_, v) => v);
const held = (rig: Rig): Bind => [[rig.names.indexOf("head"), 1]];

export function facer(model: Model, rig: Rig) {
	return { glasses: optician(model, rig), earrings: jeweller(model, rig) };
}

function optician(model: Model, rig: Rig) {
	const hold = held(rig);
	const { marks, at: rest, zones } = model;
	const front = corners(model).filter(
		(v) => rest[v * 3 + 2]! > 0.06 && zones[v * 3 + 1]! < 100,
	);
	const sides = corners(model).filter((v) => zones[v * 3 + 1]! < 100);
	const mark = (made: Made, name: string) =>
		new Vector3().fromArray(made.at, marks[name]! * 3);

	function glasses(made: Made, kind: string, frame: string): Piece[] {
		const lens = lenses[kind];
		if (!lens) return [];
		const [a, b, square] = lens;
		const irises = [mark(made, "iris_l"), mark(made, "iris_r")] as const;
		const mid = (irises[0].x + irises[1].x) / 2;
		const spread = Math.max(0.032, (irises[0].x - irises[1].x) / 2 + 0.0035);
		const cy = (irises[0].y + irises[1].y) / 2 - 0.0025;
		const half = Math.min(a, spread - 0.0065);
		/** How far the glass leans back toward its outer edge, and forward at the top. */
		const lean = (x: number, y: number) =>
			-0.3 * Math.max(0, Math.abs(x - mid) - spread) + 0.09 * (y - cy);

		// Far enough forward that nothing of the face comes through.
		let zc = -1;
		const need = (x: number, y: number, z: number) => {
			const off = Math.abs(Math.abs(x - mid) - spread) / (half + 0.0015);
			const up = Math.abs(y - cy) / (b + 0.0015);
			// The nose's flanks may come up to the rim from below: the glasses rest there.
			const nose = Math.abs(x - mid) < spread - half * 0.35 && y < cy - b * 0.3;
			if (nose || off ** square + up ** square > 1) return;
			zc = Math.max(zc, z - lean(x, y));
		};
		for (const v of front)
			need(made.at[v * 3]!, made.at[v * 3 + 1]!, made.at[v * 3 + 2]!);
		zc += 0.0022;

		const place = (g: number, angle: number, much = 1) => {
			const [c, s] = [Math.cos(angle), Math.sin(angle)];
			const low = kind === "sunglasses" && s < 0 ? 1 - 0.1 * c * g : 1;
			const x =
				mid +
				g * spread +
				half * much * Math.sign(c) * Math.abs(c) ** (2 / square);
			const y =
				cy + b * much * low * Math.sign(s) * Math.abs(s) ** (2 / square);
			return new Vector3(x, y, zc + lean(x, y));
		};
		const dark = kind === "sunglasses";
		const thin = kind === "rimlessRound" || kind === "thinSquare";
		const mesh = builder();
		const clearLens = dark ? undefined : builder();
		const uv = (): Point => (dark ? [0.75, 0.5] : [0.5, 0.5]);
		const how = { uv, bind: () => hold, line: thin ? 0.04 : 0.12 };
		const round = 20;
		for (const g of [1, -1]) {
			const rim = Array.from({ length: round }, (_, i) =>
				place(g, (i / round) * Math.PI * 2),
			);
			const half_ = kind === "half";
			mesh.tube(
				rim,
				(i) =>
					half_
						? Math.sin((i / round) * Math.PI * 2) > -0.1
							? 0.0019
							: 0.0005
						: kind === "rimlessRound"
							? 0.00075
							: kind === "thinSquare"
								? 0.00095
								: dark
									? 0.0016
									: 0.0019,
				4,
				{ ...how, loop: true },
			);
			const pane = dark ? mesh : clearLens!;
			const rings = [0.02, 0.99].map((much) =>
				Array.from({ length: round }, (_, i) =>
					place(g, (i / round) * Math.PI * 2, much),
				),
			);
			pane.loft(rings, {
				closed: true,
				toward: new Vector3(0, 0, 1),
				line: 0,
				uv: (i, k) => {
					const p = rings[i]![k]!;
					return [
						(dark ? 0.25 : 0.5) +
							((dark ? 0.23 : 0.45) * (p.x - mid - g * spread)) / half,
						0.5 - (0.45 * (p.y - cy)) / b,
					];
				},
				bind: () => hold,
			});
		}
		// Over the nose.
		const inner = spread - half;
		const noseZ = mark(made, "bridge").z + 0.0025;
		mesh.tube(
			[-1, -0.55, 0, 0.55, 1].map((f) => {
				const rise = 1 - f * f;
				const y = cy + b * 0.3 + 0.0045 * rise;
				const z = lerp(zc + lean(mid + inner, y), Math.max(zc, noseZ), rise);
				return new Vector3(mid + f * (inner + 0.0004), y, z);
			}),
			thin ? 0.0008 : 0.0014,
			4,
			{ ...how, open: true },
		);
		// The arms, past the temples and over the ears.
		const ear = [mark(made, "earroot_l"), mark(made, "earroot_r")];
		const widthAt = (y: number, z: number, g: number) => {
			let out = 0;
			for (const v of sides)
				if (
					Math.abs(made.at[v * 3 + 1]! - y) < 0.009 &&
					Math.abs(made.at[v * 3 + 2]! - z) < 0.009
				)
					out = Math.max(out, made.at[v * 3]! * g);
			return out;
		};
		for (const [e, g] of [1, -1].entries()) {
			const hinge = place(g, g > 0 ? 0.42 : Math.PI - 0.42);
			const top = new Vector3(
				ear[e]!.x + g * 0.0035,
				ear[e]!.y + 0.0215,
				ear[e]!.z - 0.002,
			);
			const corner = hinge.clone().add(new Vector3(g * 0.006, 0, -0.006));
			const along = [0.3, 0.65].map((f) => {
				const p = corner.clone().lerp(top, f);
				p.x = g * Math.max(p.x * g, widthAt(p.y, p.z, g) + 0.0022);
				return p;
			});
			const behind = top.clone().add(new Vector3(-g * 0.001, -0.004, -0.014));
			const tip = top.clone().add(new Vector3(-g * 0.006, -0.024, -0.022));
			mesh.tube(
				[hinge, corner, ...along, top, behind, tip],
				thin ? 0.0008 : 0.0014,
				4,
				how,
			);
		}
		const frames = mesh.piece(
			"glasses",
			dark ? shadeArt("#2b2f38", frame) : swatch([frame]).art,
		);
		// Thin frames would shade the eyes as if the glass were dark.
		const out: Piece[] = [{ ...frames, shadowless: true }];
		if (clearLens)
			out.push({
				...clearLens.piece("lens", lensArt()),
				translucent: true,
				shadowless: true,
			});
		return out;
	}

	return glasses;
}

function jeweller(model: Model, rig: Rig) {
	const hold = held(rig);
	const { marks, at: rest, zones } = model;
	const lobes = ([1, -1] as const).map((g) => {
		const bottom = marks[g > 0 ? "earbot_l" : "earbot_r"]!;
		return corners(model).filter(
			(v) =>
				zones[v * 3 + 1]! > 128 &&
				rest[v * 3]! * g > 0 &&
				rest[v * 3 + 1]! < rest[bottom * 3 + 1]! + 0.012,
		);
	});
	/** `size` 0 to 1 chooses among the sizes of a kind. */
	function earrings(
		made: Made,
		kind: string,
		[metal, stone]: [string, string],
		size: number,
	) {
		if (!["studs", "hoops", "drops"].includes(kind)) return;
		const { art, at } = swatch([metal, stone]);
		const mesh = builder();
		const how = { bind: () => hold, uv: () => at(0), line: 0.45 };
		const jewel = { ...how, uv: () => at(1) };
		const axes = (x: number, y: number, z: number) =>
			[new Vector3(x, 0, 0), new Vector3(0, y, 0), new Vector3(0, 0, z)] as [
				Vector3,
				Vector3,
				Vector3,
			];
		for (const [e, g] of [1, -1].entries()) {
			const lobe = new Vector3();
			let [out, low] = [0, 9];
			for (const v of lobes[e]!) {
				lobe.add(new Vector3().fromArray(made.at, v * 3));
				out = Math.max(out, made.at[v * 3]! * g);
				low = Math.min(low, made.at[v * 3 + 1]!);
			}
			lobe.divideScalar(lobes[e]!.length);
			const stud = new Vector3(
				g * (out + 0.001),
				lerp(low, lobe.y, 0.75),
				lobe.z + 0.003,
			);
			const under = new Vector3(
				g * (out - 0.001),
				low + 0.0025,
				lobe.z + 0.002,
			);
			if (kind === "studs")
				mesh.ball(stud, axes(0.0035, 0.0042, 0.0042), 6, 8, jewel);
			if (kind === "hoops") {
				const r = lerp(0.0095, 0.023, size);
				const turn = new Vector3(-g * 0.72, 0, 0.69);
				mesh.tube(
					Array.from({ length: 16 }, (_, i) => {
						const a = (i / 16) * Math.PI * 2;
						return under
							.clone()
							.addScaledVector(turn, Math.sin(a) * r * 0.92)
							.add(new Vector3(g * 0.0015, Math.cos(a) * r - r, 0));
					}),
					0.0013 + size * 0.0011,
					4,
					{ ...how, loop: true },
				);
			}
			if (kind === "drops") {
				const long = lerp(0.008, 0.018, size);
				const hang = under.clone().add(new Vector3(g * 0.0025, -long, 0));
				mesh.ball(stud, axes(0.0026, 0.003, 0.003), 4, 6, how);
				mesh.tube([under, hang], 0.0006, 4, how);
				mesh.ball(
					hang.clone().add(new Vector3(0, -0.0065, 0)),
					axes(0.0046, 0.0078, 0.0046),
					5,
					7,
					jewel,
				);
			}
		}
		return mesh.piece("earrings", art);
	}

	return earrings;
}
