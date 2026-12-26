/** Coat volume shares the skin. Only free-standing tufts need their own geometry. */
import type { SettledAnimal } from "./asked";
import type { MadeAnimal } from "./animal";
import { facing, type Piece } from "./piece";
import { BONE_INDEX, rotateBoneChain } from "./rig";
import { restPose } from "./support";
import { rngOf, speciesOf } from "./species";

type Vec3 = [number, number, number];

function ramp(lo: number, hi: number, x: number) {
	const u = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
	return u * u * (3 - 2 * u);
}

/** Displace a welded corner only once. Rolling the tips back over the next
 * ring makes a continuous scalloped silhouette while retaining the rig. */
export function shapeCoat(a: MadeAnimal, same: Uint32Array) {
	const { settled: s, at, normal, anat, shoulderHeight: h } = a;
	const first = speciesOf(s.species);
	const second = s.mixWith ? speciesOf(s.mixWith) : first;
	const preset = s.mixAmount >= 0.5 ? second : first;
	const loft = { smooth: 0, double: 0.026, long: 0.018, curly: 0.079 };
	const { wool, mane, ruff, kind } = s.coat;
	// Long coats have the same underlying hide as short coats. Their
	// distinctive depth comes from the direction and length of the hair.
	const long = kind === "long";
	const hide = preset.coat.kind === "long" ? 0 : loft[preset.coat.kind];
	const extra = loft[kind] - (long ? 0 : hide);
	const brush =
		s.tail.bushiness -
		(first.tail.bushiness * (1 - s.mixAmount) +
			second.tail.bushiness * s.mixAmount);
	if (!long && !wool && !mane && !extra && !brush && !ruff) return;
	for (let v = 0; v < same.length; v++) {
		const i = v * 3,
			o = v * 5;
		if (same[v] !== v) {
			const from = same[v]! * 3;
			for (let k = 0; k < 3; k++) at[i + k] = at[from + k]!;
			continue;
		}
		const p = anat[o + 3]!,
			t = anat[o + 2]!,
			u = anat[o]!;
		if (p === 8) continue;
		const x = at[i]! / h,
			y = at[i + 1]! / h,
			z = at[i + 2]! / h;
		let amount = 0;
		const theta = anat[o + 1]!;
		if (long) {
			const density = 0.88 + 0.15 * ruff;
			if (p === 3) {
				// A fan, not a cylinder. The underside trails towards the
				// tip while the dorsal contour follows the tail bones.
				const fan = ramp(0.035, 0.38, t) * ramp(1.016, 0.43, t);
				const fringe = ramp(0.92, 3.18, theta);
				const silk =
					Math.sin(32 * t + theta * 1.65) + 0.36 * Math.sin(58 * t + theta * 2);
				const plume = s.tail.kind === "bushy";
				const length =
					(plume ? 0.064 + 0.086 * s.tail.bushiness : 0.041) * fan * fringe;
				const hang = Math.min(
					length * (1 + 0.088 * silk),
					Math.max(0, y * 0.45),
				);
				at[i + 1]! -= h * hang;
				at[i + 2]! -= h * (0.58 * hang + 0.133 * t * t * s.tail.bushiness);
				amount += fan * ((plume ? 0.007 : 0.044) + 0.005 * silk);
			} else if (p < 2) {
				const bib = ramp(0.58, 0.746, u) * ramp(0.87, 0.796, u);
				const apron = ramp(0.08, 0.29, u) * ramp(0.68, 0.5, u);
				const locks =
					0.011 * Math.cos(17 * theta - 21 * u) +
					0.007 * Math.sin(27 * theta + 51 * u);
				const chest = bib * ramp(1.24, 2.86, theta);
				const skirt = apron * ramp(1.14, 2.95, theta);
				at[i + 1]! -=
					h *
					density *
					(chest * (0.046 + locks) +
						skirt * (0.06 + 0.012 * Math.cos(u * 74 + theta)));
				at[i + 2]! += h * density * (chest * (0.042 + locks) - skirt * 0.045);
				at[i]! +=
					h *
					density *
					bib *
					ramp(0.5, 1.54, theta) *
					Math.sign(x) *
					Math.sin(theta) *
					(0.013 + 0.67 * locks);
			}
		}
		if (p === 3) {
			const plume = ramp(0.08, 0.42, t) * ramp(1, 0.87, t);
			const nap = Math.cos(9 * anat[o + 1]! + t * 3.5);
			amount +=
				brush * 0.034 * ramp(0.01, 0.28, t) * ramp(1.01, 0.82, t) +
				s.tail.bushiness * plume * (0.015 + 0.008 * nap);
		} else {
			const torso =
				p < 2 ? ramp(0.884, 0.753, u) : p >= 4 ? ramp(0.37, 0.03, t) : 0;
			const crown =
				p === 1 && s.family === "carnivore"
					? ramp(0.79, 0.87, u) *
						ramp(0.94, 0.89, u) *
						ramp(1.1, 0.58, anat[o + 1]!)
					: 0;
			const curls =
				Math.sin(28 * z + 1.6 * Math.sin(25 * y)) *
				Math.cos(21 * x - 16 * y + 1.9 * Math.sin(z * 19));
			const coat =
				wool *
				(0.093 + 0.024 * curls + 0.01 * Math.cos(36 * z + 29 * y - 23 * x));
			amount = torso * (coat + extra) + crown * wool * 0.087;
			if (p >= 4 || (p === 0 && y < 0.78)) {
				const fade = ramp(0.76, 0.49, y);
				const radius = Math.hypot(x, y - 0.78) + 0.01;
				at[i]! += (h * fade * amount * x) / radius;
				at[i + 1]! += (h * fade * amount * (y - 0.78)) / radius;
				amount *= 1 - fade;
			}
			if (p < 2) {
				const collar = ramp(0.49, 0.73, u) * ramp(0.881, 0.805, u);
				const angle = Math.atan2(x, y - 0.9);
				// Lay the ruff down and back from the jaw. Keep it off the
				// shoulder socket, even where the atlas changes islands.
				const flank = ramp(0.46, 1.49, theta);
				const bib = ramp(1.47, 2.93, theta);
				const crownWeight = ramp(0.694, 0.745, u) * ramp(0.855, 0.82, u);
				const course = u + 0.012 * bib + 0.003 * Math.cos(theta * 11);
				const wave = Math.cos((course - 0.748) * Math.PI * 34);
				const layers =
					crownWeight * (0.04 + 0.048 * flank + 0.025 * bib + 0.019 * wave);
				const cheek =
					ramp(0.835, 0.88, u) *
					ramp(0.919, 0.887, u) *
					ramp(1.03, 1.53, theta) *
					ramp(2.62, 1.99, theta);
				const loft =
					ruff *
					(long ? ramp(0.87, 0.807, u) * 0.68 : 1) *
					(layers + cheek * (0.051 + 0.016 * Math.cos((theta - 1.63) * 13)));
				at[i]! += h * loft * Math.sin(theta) * Math.sign(x);
				at[i + 1]! -= h * loft * (0.18 + 0.51 * flank);
				at[i + 2]! += h * loft * (0.95 * bib - 0.19);
				amount +=
					collar *
					mane *
					(0.205 +
						0.034 * Math.cos(10 * angle + 5 * z) +
						0.026 * Math.sin(28 * z - 3 * angle));
				at[i + 2]! -= h * collar * mane * 0.057;
			}
			if (p >= 4 && s.family === "carnivore") {
				amount += wool * 0.039 * ramp(0.39, 0.53, t) * ramp(0.73, 0.62, t);
			}
		}
		for (let k = 0; k < 3; k++) at[i + k]! += h * amount * normal[i + k]!;
	}
}

/** The joint relaxation would erase the narrow fringe at the elbow.
 * Apply it afterwards and fade it out before reaching the pads. */
export function featherLegs(a: MadeAnimal, same: Uint32Array) {
	const { at, anat, shoulderHeight: h, settled: s } = a;
	if (s.coat.kind !== "long") return;
	const density = 0.59 + 0.52 * s.coat.ruff;
	for (let v = 0; v < same.length; v++) {
		const i = 3 * v,
			k = v * 5;
		if (same[v] !== v) {
			const j = same[v]! * 3;
			for (let n = 0; n < 3; n++) at[i + n] = at[j + n]!;
			continue;
		}
		const part = anat[k + 3]!;
		if (part < 4 || part > 7) continue;
		const t = anat[k + 2]!,
			theta = anat[k + 1]!;
		const rear = ramp(1.94, 0.03, theta);
		const fringe =
			part >= 6
				? 0.111 * ramp(0.03, 0.21, t) * ramp(0.571, 0.27, t)
				: 0.072 * ramp(0.155, 0.38, t) * ramp(0.703, 0.46, t);
		const length = h * density * rear * fringe;
		at[i + 2]! -= (1 + 0.105 * Math.sin(56 * t + theta)) * length;
		at[i + 1]! -= length * 0.52;
		at[i]! += length * 0.25 * Math.sin(theta) * Math.sign(at[i]!);
	}
}

function addPuffSphere(
	pos: number[],
	uv: number[],
	idx: number[],
	of: number[],
	hold: number[],
	center: Vec3,
	rx: number,
	ry: number,
	rz: number,
	weights: readonly number[],
	rings = 5,
	segs = 7,
) {
	const start = pos.length / 3;
	for (let r = 0; r <= rings; r++) {
		const phi = (Math.PI * r) / rings;
		for (let s = 0; s < segs; s++) {
			const th = (2 * Math.PI * s) / segs;
			pos.push(
				center[0] + Math.sin(phi) * Math.sin(th) * rx,
				center[1] + Math.cos(phi) * ry,
				center[2] + Math.sin(phi) * Math.cos(th) * rz,
			);
			uv.push(s / segs, r / rings);
			of.push(weights[0]!, weights[1]!, weights[2]!, weights[3]!);
			hold.push(weights[4]!, weights[5]!, weights[6]!, weights[7]!);
		}
	}
	for (let r = 0; r < rings; r++) {
		for (let s = 0; s < segs; s++) {
			const sn = (s + 1) % segs;
			const a = start + r * segs + s;
			const b = start + r * segs + sn;
			const c = start + (r + 1) * segs + sn;
			const d = start + (r + 1) * segs + s;
			if (r > 0) idx.push(a, b, d);
			if (r < rings - 1) idx.push(b, c, d);
		}
	}
}

function addLockTuft(
	pos: number[],
	uv: number[],
	idx: number[],
	of: number[],
	hold: number[],
	root: Vec3,
	dir: Vec3,
	len: number,
	width: number,
	droop: number,
	weights: readonly number[],
) {
	const start = pos.length / 3;
	const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
	const d: Vec3 = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
	const ref: Vec3 = Math.abs(d[1]) < 0.85 ? [0, 1, 0] : [0, 0, 1];
	const sx = d[1] * ref[2] - d[2] * ref[1];
	const sy = d[2] * ref[0] - d[0] * ref[2];
	const sz = d[0] * ref[1] - d[1] * ref[0];
	const sl = Math.hypot(sx, sy, sz) || 1;
	const side: Vec3 = [sx / sl, sy / sl, sz / sl];
	const nx = side[1] * d[2] - side[2] * d[1];
	const ny = side[2] * d[0] - side[0] * d[2];
	const nz = side[0] * d[1] - side[1] * d[0];
	const steps = 2;
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const w = width * (1 - 0.78 * t) * (1 + 0.25 * Math.sin(t * Math.PI));
		const h = width * 0.52 * (1 - 0.78 * t);
		const cx = root[0] + d[0] * len * t;
		const cy = root[1] + d[1] * len * t - droop * len * t * t;
		const cz = root[2] + d[2] * len * t;
		for (let k = 0; k < 4; k++) {
			const ang = (k * Math.PI) / 2;
			const cs = Math.cos(ang) * w;
			const sn = Math.sin(ang) * h;
			pos.push(
				cx + side[0] * cs + nx * sn,
				cy + side[1] * cs + ny * sn,
				cz + side[2] * cs + nz * sn,
			);
			uv.push(k / 4, t);
			of.push(weights[0]!, weights[1]!, weights[2]!, weights[3]!);
			hold.push(weights[4]!, weights[5]!, weights[6]!, weights[7]!);
		}
	}
	for (let i = 0; i < steps; i++) {
		for (let k = 0; k < 4; k++) {
			const kn = (k + 1) % 4;
			const a = start + i * 4 + k;
			const b = start + i * 4 + kn;
			const c = start + (i + 1) * 4 + kn;
			const dIdx = start + (i + 1) * 4 + k;
			idx.push(a, b, c, a, c, dIdx);
		}
	}
}

function makeSolidPiece(
	name: string,
	pos: number[],
	uv: number[],
	idx: number[],
	of: number[],
	hold: number[],
	colourTop: string,
	colourBot: string,
	thin = false,
	shadowless = false,
	outlineScale?: number,
): Piece | null {
	if (idx.length === 0) return null;
	const at = new Float32Array(pos);
	const index = new Uint32Array(idx);
	const normal = facing(at, index);
	return {
		name,
		at,
		normal,
		uv: new Float32Array(uv),
		index,
		of: new Uint8Array(of),
		hold: new Uint8Array(hold),
		thin,
		shadowless,
		outlineScale,
		gradient: [colourTop, colourBot],
		art: {
			key: `fur:${name}:${colourTop}:${colourBot}`,
			width: 64,
			height: 64,
			draw: (ctx) => {
				const g = ctx.createLinearGradient(0, thin ? 64 : 0, 0, thin ? 0 : 64);
				g.addColorStop(0, colourTop);
				g.addColorStop(1, colourBot);
				ctx.fillStyle = g;
				ctx.fillRect(0, 0, 64, 64);
				if (thin) {
					// Continue the brushed texture to the silhouette.
					for (let i = 0; i < 30; i++) {
						ctx.strokeStyle = i % 3 ? colourBot : colourTop;
						ctx.globalAlpha = 0.13 + 0.09 * Math.sin(i * 3.8);
						ctx.lineWidth = 1.45;
						ctx.beginPath();
						ctx.moveTo(i * 2.2, 64);
						ctx.quadraticCurveTo(i * 2.2 - 6, 30, i * 2.2 + 1, 0);
						ctx.stroke();
					}
					ctx.globalAlpha = 1;
				}
			},
		},
	};
}

/** Short curved strips overlap the continuous undercoat. Locate the
 * root on the finished skin by station and meridian, and inherit its
 * four bone weights so the fringe follows even a mixed or resized dog. */
function feathering(a: MadeAnimal) {
	const { at, anat, shoulderHeight: h, settled: s } = a;
	const pos: number[] = [],
		uv: number[] = [],
		idx: number[] = [];
	const of: number[] = [],
		hold: number[] = [];
	const rng = rngOf(s.seed + 711);
	const cross = (a: Vec3, b: Vec3): Vec3 => [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0],
	];
	const unit = (v: Vec3): Vec3 => {
		const l = Math.hypot(...v);
		return [v[0] / l, v[1] / l, v[2] / l];
	};
	// Project only the exposed tips onto the floor in each resting
	// pose. Transform the floor plane into the lock’s rest space with
	// its own skin weights, so GLB playback uses the same fitted fringe.
	const floors = (["sit", "lie"] as const).map((pose) => {
		const frame = restPose(a.rest, a.family, h, pose);
		return {
			m: rotateBoneChain(a.rest, frame.rotations).matrices,
			height: frame.rootOffsetY,
		};
	});
	function fitTips(root: number, start: number) {
		for (const { m, height } of floors) {
			let x = 0,
				y = 0,
				z = 0,
				d = height - 0.004 * h;
			for (let k = root * 4; k < root * 4 + 4; k++) {
				const j = a.of[k]! * 12 + 4,
					w = a.hold[k]! / 255;
				x += w * m[j]!;
				y += w * m[j + 1]!;
				z += w * m[j + 2]!;
				d += w * m[j + 3]!;
			}
			const sq = Math.max(0.25, x * x + y * y + z * z);
			for (let i = start * 3; i < pos.length; i += 3) {
				const penetration =
					-(pos[i]! * x + pos[i + 1]! * y + pos[i + 2]! * z + d) / sq;
				if (penetration > 0) {
					pos[i]! += penetration * x;
					pos[i + 1]! += penetration * y;
					pos[i + 2]! += penetration * z;
				}
			}
		}
	}
	function lock(
		part: number,
		side: number,
		station: number,
		angle: number,
		dir: Vec3,
		width: number,
		lift: number,
	) {
		let best = Infinity,
			root = -1;
		for (let i = 0; i < at.length / 3; i++) {
			const k = 5 * i;
			if (anat[k + 3] !== part || side * at[3 * i]! <= 0) continue;
			const gap =
				(anat[k + (part < 2 ? 0 : 2)]! - station) * (part < 2 ? 46 : 13);
			const d = gap ** 2 + (anat[k + 1]! - angle) ** 2;
			if (d < best) {
				root = i;
				best = d;
			}
		}
		if (root < 0) return;
		const outward: Vec3 =
			part < 2 ? [side * Math.sin(angle), 0, -Math.cos(angle)] : [side, 0, 0];
		const across = unit(cross(dir, outward));
		const ridge = unit(cross(across, dir));
		const start = pos.length / 3;
		const length = h * (0.87 + 0.25 * rng());
		const flick = rng() - 0.5;
		const brightness = (part === 1 ? 0.48 : 0.64) + 0.31 * rng();
		for (const t of [0, 0.4, 0.73, 1]) {
			const arch = Math.sin(Math.PI * t);
			for (const edge of t === 1 ? [0] : [-1, 0, 1]) {
				const bend =
					width * (edge * (1 - t ** 1.45) + flick * t * t + 0.26 * arch);
				const depth =
					-0.029 * (1 - t) +
					lift * (0.13 * t + 0.83 * arch) +
					width * (0.14 - 0.6 * Math.abs(edge)) * (1 - t);
				for (let j = 0; j < 3; j++)
					pos.push(
						at[3 * root + j]! +
							length * (dir[j]! * t + across[j]! * bend + ridge[j]! * depth),
					);
				uv.push(
					0.5 + 0.5 * edge,
					(0.19 + t * 0.81) * brightness * (1 - 0.29 * Math.abs(edge)),
				);
				for (let j = 0; j < 4; j++) {
					of.push(a.of[4 * root + j]!);
					hold.push(a.hold[4 * root + j]!);
				}
			}
		}
		fitTips(root, start);
		for (let row = 0; row < 3; row++)
			for (let k = 0; k < 2; k++) {
				const i = start + 3 * row + k;
				if (row === 2) idx.push(i, i + 1, start + 9);
				else idx.push(i, i + 1, i + 3, i + 1, i + 4, i + 3);
			}
	}
	for (const side of [-1, 1]) {
		const bib = 0.81 + 0.26 * s.coat.ruff;
		for (let j = 0; j < 8; j++) {
			const angle = 1.38 + j * 0.23;
			const station = (j % 2 ? 0.76 : 0.804) + 0.009 * rng();
			lock(
				1,
				side,
				station,
				angle,
				[
					side * (0.028 + (0.009 * j) / 7) * bib,
					-(0.121 + 0.016 * (j % 3)) * bib,
					-0.07 + (0.01 * j) / 7,
				],
				0.046,
				0.017,
			);
		}
		const fore = side > 0 ? 4 : 5,
			hind = fore + 2;
		for (let j = 0; j < 4; j++) {
			lock(
				fore,
				side,
				0.29 + j * 0.073,
				1.02,
				[side * 0.02, -0.109 + 0.011 * j, -0.079 + 0.007 * j],
				0.026,
				0.016,
			);
			lock(
				hind,
				side,
				0.155 + j * 0.077,
				0.85,
				[side * 0.011, -0.155 + 0.012 * j, -0.092 + 0.01 * j],
				0.043,
				0.022,
			);
		}
		if (s.tail.kind === "bushy") {
			const brush = 0.5 + 0.5 * s.tail.bushiness;
			for (let j = 0; j < 9; j++) {
				const t = 0.079 + 0.084 * j;
				const fan = brush * Math.sin(Math.PI * t);
				lock(
					3,
					side,
					t,
					1.96 + 0.14 * Math.sin(j * 2.21),
					[
						side * 0.004,
						-(0.014 + 0.128 * fan) * brush,
						-(0.109 + 0.008 * t) * brush,
					],
					0.045 * brush,
					0.009,
				);
			}
		}
	}
	return makeSolidPiece(
		"feathering",
		pos,
		uv,
		idx,
		of,
		hold,
		s.coat.baseColour,
		s.coat.subColour,
		true,
		true,
	);
}

export function buildFurPieces(
	settled: SettledAnimal,
	animal: MadeAnimal,
): Piece[] {
	const pieces: Piece[] = [];
	const H = animal.shoulderHeight;

	if (settled.coat.kind === "long") {
		const fringe = feathering(animal);
		if (fringe) pieces.push(fringe);
	}
	// Goat beard (weighted to jaw bone)
	if (settled.coat.beard > 0.1) {
		const amt = settled.coat.beard;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const jtIdx = BONE_INDEX.jaw * 3;
		const tip: Vec3 = [
			animal.rest.tail[jtIdx]!,
			animal.rest.tail[jtIdx + 1]!,
			animal.rest.tail[jtIdx + 2]!,
		];
		const w = [BONE_INDEX.jaw, 0, 0, 0, 255, 0, 0, 0];
		for (let i = -2; i <= 2; i++) {
			const root: Vec3 = [
				tip[0] + i * 0.014 * H,
				tip[1] - 0.008 * H,
				tip[2] - 0.025 * H - Math.abs(i) * 0.012 * H,
			];
			addLockTuft(
				pos,
				uv,
				idx,
				of,
				hold,
				root,
				[i * 0.06, -0.95, -0.22],
				(0.14 - Math.abs(i) * 0.018) * H * amt,
				0.018 * H,
				0.05,
				w,
			);
		}
		const p = makeSolidPiece(
			"goat_beard",
			pos,
			uv,
			idx,
			of,
			hold,
			settled.coat.baseColour,
			settled.coat.subColour,
		);
		if (p) pieces.push(p);
	}

	// Lion tail tip tuft (bushy/curled tails are now smoothly thick in the base mesh itself!)
	if (settled.tail.bushiness > 0.25 && settled.tail.kind === "tufted") {
		const amt = settled.tail.bushiness;
		const pos: number[] = [];
		const uv: number[] = [];
		const idx: number[] = [];
		const of: number[] = [];
		const hold: number[] = [];
		const ti = BONE_INDEX.tail5 * 3;
		const end: Vec3 = [
			animal.rest.tail[ti]!,
			animal.rest.tail[ti + 1]!,
			animal.rest.tail[ti + 2]!,
		];
		const w = [BONE_INDEX.tail5, 0, 0, 0, 255, 0, 0, 0];
		addPuffSphere(
			pos,
			uv,
			idx,
			of,
			hold,
			end,
			0.052 * H * amt,
			0.058 * H * amt,
			0.065 * H * amt,
			w,
			5,
			7,
		);
		const p = makeSolidPiece(
			"tail_tuft",
			pos,
			uv,
			idx,
			of,
			hold,
			settled.coat.accentColour,
			settled.coat.accentColour,
		);
		if (p) pieces.push(p);
	}

	return pieces;
}
