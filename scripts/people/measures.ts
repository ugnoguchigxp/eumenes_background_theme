import type { Model } from "./model";
/** Where everything is on the standing body, and the sizes that have a name. Lengths are metres. */

interface Shape {
	x: (v: number) => number;
	y: (v: number) => number;
	z: (v: number) => number;
	count: number;
	group: (name: string) => (v: number) => boolean;
}
type Fits = (v: number) => boolean;

/** Corners with a name. `_l` is the person's own left, where x grows. */
export function places({ x, y, z, count, group }: Shape) {
	const all = Array.from({ length: count }, (_, v) => v);
	const most = (fits: Fits, much: (v: number) => number) => {
		const [first, ...rest] = all.filter(fits);
		if (first === undefined) throw new Error("nothing there");
		return rest.reduce((a, b) => (much(b) > much(a) ? b : a), first);
	};
	const skin = group("skin_exterior");
	const near = (to: [number, number, number], fits: Fits = skin) =>
		most(fits, (v) => -Math.hypot(x(v) - to[0], y(v) - to[1], z(v) - to[2]));
	const mid: Fits = (v) => Math.abs(x(v)) < 0.0025;
	const both =
		(...fits: Fits[]): Fits =>
		(v) =>
			fits.every((f) => f(v));
	const chin = both(group("chin_region"), mid);
	const nose = group("nose_region");
	const upper = group("upper_lip");
	const lower = group("lower_lip");
	const marks: Record<string, number> = {
		crown: most(both(skin, mid), y),
		chin: most(chin, (v) => -y(v)),
		pogonion: most(chin, z),
		nosetip: most(both(nose, mid), z),
		glabella: most(both(group("middle_brow_region"), mid), z),
		hairline: most(both(group("forehead_region"), mid), y),
		forehead: near([0, 1.638, 0.13]),
		nasion: near([0, 1.603, 0.135], both(nose, mid)),
		bridge: near([0, 1.592, 0.143], both(nose, mid)),
		subnasale: near([0, 1.553, 0.142], both(skin, mid)),
		lip1: most(both(upper, mid), y),
		lip2: most(both(upper, mid), (v) => -y(v)),
		lip3: most(both(lower, mid), y),
		lip4: most(both(lower, mid), (v) => -y(v)),
		occiput: most(
			both(skin, mid, (v) => y(v) > 1.56),
			(v) => -z(v),
		),
	};
	const lidRows: number[][] = [];
	const balls: { has: Fits; iris: [number, number]; radius: number }[] = [];
	for (const [side, g, eye] of [
		["l", 1, "left_eye"],
		["r", -1, "right_eye"],
	] as const) {
		const own: Fits = (v) => x(v) * g > 0;
		const out = (v: number) => x(v) * g;
		const socket = both(group("eye_sockets"), own);
		const middle = both(socket, (v) => Math.abs(out(v) - 0.031) < 0.004);
		const ears = both(group("ears"), own);
		const at = (a: number, b: number, c: number) => near([a * g, b, c]);
		const ball = group(eye);
		const shell = all.filter(both(ball, group("eye_exteriors")));
		const centre = [x, y, z].map(
			(of) =>
				(shell.reduce((a, v) => Math.max(a, of(v)), -9) +
					shell.reduce((a, v) => Math.min(a, of(v)), 9)) /
				2,
		) as [number, number, number];
		const from = (v: number) =>
			Math.hypot(x(v) - centre[0], y(v) - centre[1], z(v) - centre[2]);
		const radius = shell.map(from).sort((a, b) => a - b)[shell.length >> 1]!;
		Object.assign(marks, {
			[`ala_${side}`]: most(
				both(nose, own, (v) => y(v) < 1.575),
				out,
			),
			[`mouth_${side}`]: most(
				both((v) => upper(v) || lower(v), own),
				out,
			),
			[`eyeout_${side}`]: most(socket, out),
			[`eyein_${side}`]: most(socket, (v) => -out(v)),
			[`lidup_${side}`]: most(middle, y),
			[`liddn_${side}`]: most(middle, (v) => -y(v)),
			[`zyg_${side}`]: at(0.0675, 1.588, 0.085),
			[`gon_${side}`]: at(0.058, 1.527, 0.068),
			[`cheek_${side}`]: at(0.044, 1.545, 0.115),
			[`bone_${side}`]: at(0.05, 1.578, 0.117),
			[`temple_${side}`]: at(0.071, 1.628, 0.085),
			[`browmid_${side}`]: at(0.034, 1.622, 0.132),
			[`browin_${side}`]: at(0.014, 1.617, 0.136),
			[`browout_${side}`]: at(0.055, 1.62, 0.112),
			[`ear_${side}`]: most(ears, out),
			[`eartop_${side}`]: most(ears, y),
			[`earbot_${side}`]: most(ears, (v) => -y(v)),
			[`earroot_${side}`]: at(0.074, 1.575, 0.045),
			[`iris_${side}`]: most(both(ball, group("irises")), z),
		});
		// The edge of the upper lid, from the nose outward: where the skin leaves the eyeball.
		const lid = all.filter(
			both(
				skin,
				own,
				(v) =>
					z(v) > centre[2] &&
					y(v) > centre[1] - 0.0035 &&
					from(v) - radius > 0.0002 &&
					from(v) - radius < 0.0032,
			),
		);
		const row: number[] = [];
		for (let i = 0; i < 26; i++) {
			const t = -0.0098 + (0.0224 * i) / 25;
			const here = lid.filter(
				(v) => Math.abs(out(v) - centre[0] * g - t) < 0.0011,
			);
			if (!here.length) continue;
			const much = (v: number) =>
				z(v) -
				0.9 * Math.abs(from(v) - radius - 0.0014) -
				0.35 * Math.max(0, y(v) - centre[1] - 0.0062);
			const best = here.reduce((a, b) => (much(b) > much(a) ? b : a));
			if (!row.includes(best)) row.push(best);
		}
		lidRows.push(row);
		const iris = all.filter(both(ball, group("irises")));
		const middleOf = (of: (v: number) => number) =>
			iris.reduce((a, v) => a + of(v), 0) / iris.length;
		const to: [number, number] = [middleOf(x), middleOf(y)];
		balls.push({
			has: ball,
			iris: to,
			radius: Math.max(
				...iris.map((v) => Math.hypot(x(v) - to[0], y(v) - to[1])),
			),
		});
	}
	return { marks, lidRows, balls };
}

export interface Place extends Shape {
	holder: string[];
	marks: Record<string, number>;
	joint: (name: string, axis: number) => number;
	bone: (name: string) => number;
}
/** A size out of one way of differing: where it moves the corners (`by`) and the bones (`bone`). */
type Size = (by: Float32Array, bone: Float32Array) => number;

export function sizes(place: Place) {
	const { x, y, z, count, group, holder, marks, joint, bone } = place;
	const m = (name: string) => {
		const v = marks[name];
		if (v === undefined) throw new Error(`no mark ${name}`);
		return v;
	};
	/** `a+b-c-d` along an axis: how far the middle of a and b lies from the middle of c and d. */
	const gap = (plus: string[], minus: string[], axis: 0 | 1 | 2): Size => {
		const p = plus.map(m);
		const q = minus.map(m);
		return (by) =>
			p.reduce((a, v) => a + by[v * 3 + axis]!, 0) / p.length -
			q.reduce((a, v) => a + by[v * 3 + axis]!, 0) / q.length;
	};
	const pair = (name: string) => [`${name}_l`, `${name}_r`];
	const wide = (name: string) => gap([`${name}_l`], [`${name}_r`], 0);
	const less =
		(a: Size, b: Size): Size =>
		(...by) =>
			a(...by) - b(...by);
	const eyeWide: Size = (by) =>
		(wide("eyeout")(by, by) - wide("eyein")(by, by)) / 2;
	const faceSizes: Record<string, Size> = {
		faceLength: gap(["glabella"], ["chin"], 1),
		foreheadHeight: gap(["hairline"], ["glabella"], 1),
		cheekboneWidth: wide("zyg"),
		jawWidth: wide("gon"),
		jawHeight: gap(pair("gon"), ["chin"], 1),
		templeWidth: wide("temple"),
		cheekFullness: wide("cheek"),
		chinLength: gap(["lip4"], ["chin"], 1),
		chinForward: gap(["pogonion"], ["subnasale"], 2),
		browRidge: gap(["glabella"], ["forehead"], 2),
		eyeOpening: gap(pair("lidup"), pair("liddn"), 1),
		eyeWidth: eyeWide,
		eyeSpacing: (by) => (wide("eyeout")(by, by) + wide("eyein")(by, by)) / 2,
		eyeHeight: gap([...pair("eyein"), ...pair("eyeout")], ["nasion"], 1),
		eyeSlant: gap(pair("eyeout"), pair("eyein"), 1),
		eyeDepth: gap(pair("browmid"), pair("lidup"), 2),
		browHeight: gap(pair("browmid"), pair("lidup"), 1),
		noseLength: gap(["nasion"], ["subnasale"], 1),
		noseWidth: wide("ala"),
		noseBridge: gap(["bridge"], pair("eyein"), 2),
		noseForward: gap(["nosetip"], ["subnasale"], 2),
		noseUpturn: gap(["nosetip"], ["subnasale"], 1),
		mouthWidth: wide("mouth"),
		mouthHeight: gap(["subnasale"], ["lip2"], 1),
		upperLip: gap(["lip1"], ["lip2"], 1),
		lowerLip: gap(["lip3"], ["lip4"], 1),
		lipForward: gap(["lip2", "lip3"], ["subnasale"], 2),
		earLength: gap(pair("eartop"), pair("earbot"), 1),
		earSpread: less(wide("ear"), wide("zyg")),
	};

	const all = Array.from({ length: count }, (_, v) => v);
	const held =
		(...names: string[]) =>
		(v: number) =>
			names.includes(holder[v]!);
	const skin = group("skin_exterior");
	const axisOf = [x, y, z];
	/** How wide (0) or deep (2) the body is at a height, of the corners that fit. */
	const slice = (
		height: number,
		axis: 0 | 2,
		fits: Fits,
		half = 0.012,
	): Size => {
		const of = axisOf[axis]!;
		const ring = all
			.filter((v) => skin(v) && fits(v) && Math.abs(y(v) - height) < half)
			.sort((a, b) => of(b) - of(a));
		if (ring.length < 12) throw new Error(`too few at ${height}`);
		const mean = (list: number[]) => (by: Float32Array) =>
			list.reduce((a, v) => a + by[v * 3 + axis]!, 0) / list.length;
		const front = mean(ring.slice(0, 6));
		const back = mean(ring.slice(-6));
		return (by) => front(by) - back(by);
	};
	/** How far the front of the body stands out at a spot. */
	const front = (across: number, height: number): Size => {
		const near = all
			.filter((v) => skin(v) && z(v) > 0.02 && trunk(v))
			.sort(
				(a, b) =>
					Math.hypot(Math.abs(x(a)) - across, y(a) - height) -
					Math.hypot(Math.abs(x(b)) - across, y(b) - height),
			)
			.slice(0, 8);
		return (by) => near.reduce((a, v) => a + by[v * 3 + 2]!, 0) / near.length;
	};
	const trunk = held("hips", "spine_1", "spine_2", "spine_3");
	const legs = held("left_leg", "left_knee");
	const hips = joint("hips", 1);
	const knee = joint("left_knee", 1);
	const ankle = joint("left_foot", 1);
	const bones = (a: string, b: string, axis: 0 | 1): Size => {
		const i = bone(a) * 3 + axis;
		const j = bone(b) * 3 + axis;
		return (_, by) => by[i]! - by[j]!;
	};
	const way = [0, 1, 2].map(
		(k) => joint("left_elbow", k) - joint("left_arm", k),
	);
	const long = Math.hypot(...way);
	const along = way.map((n) => n / long) as [number, number, number];
	const across = [-along[1], along[0]] as const;
	const ring = all
		.filter((v) => {
			const t = [x(v), y(v), z(v)].reduce(
				(a, n, k) => a + (n - joint("left_arm", k)) * along[k]!,
				0,
			);
			return holder[v] === "left_arm" && Math.abs(t - 0.16) < 0.012;
		})
		.sort(
			(a, b) =>
				x(b) * across[0] +
				y(b) * across[1] -
				x(a) * across[0] -
				y(a) * across[1],
		);
	const arm: Size = (by) => {
		const mean = (list: number[]) =>
			list.reduce(
				(a, v) => a + by[v * 3]! * across[0] + by[v * 3 + 1]! * across[1],
				0,
			) / list.length;
		return mean(ring.slice(0, 4)) - mean(ring.slice(-4));
	};
	const breast = front(0.09, 1.245);
	const above = front(0.09, 1.345);
	const below = front(0.09, 1.155);
	const sternum = front(0, 1.27);
	const spine: Size = (() => {
		const near = all
			.filter((v) => skin(v) && z(v) < 0 && trunk(v))
			.sort(
				(a, b) =>
					Math.hypot(Math.abs(x(a)) - 0.05, y(a) - 1.27) -
					Math.hypot(Math.abs(x(b)) - 0.05, y(b) - 1.27),
			)
			.slice(0, 8);
		return (by) => near.reduce((a, v) => a + by[v * 3 + 2]!, 0) / near.length;
	})();
	const bodySizes: Record<string, Size> = {
		height: (by) => by[m("crown") * 3 + 1]!,
		shoulderWidth: bones("left_arm", "right_arm", 0),
		chestDepth: less(sternum, spine),
		bust: (...by) => breast(...by) - (above(...by) + below(...by)) / 2,
		waistWidth: slice(1.12, 0, trunk),
		belly: slice(1.08, 2, trunk),
		hipWidth: slice(
			hips - 0.02,
			0,
			held("hips", "left_leg", "right_leg", "spine_1"),
		),
		thigh: slice((hips + knee) / 2, 0, legs),
		calf: slice((knee * 2 + ankle) / 3 + 0.03, 0, legs),
		armThickness: arm,
		neckThickness: slice(1.475, 0, held("neck", "head"), 0.008),
		legLength: bones("left_leg", "left_foot", 1),
		armLength: (_, by) => {
			const a = bone("left_hand") * 3;
			const b = bone("left_arm") * 3;
			return along.reduce(
				(sum, n, k) => sum + n * (by[a + k]! - by[b + k]!),
				0,
			);
		},
	};
	return { faceSizes, bodySizes };
}

/** Resolve the measurement rings once per model, using the strongest bone at each vertex. */
export function bodyRings(model: Model) {
	const { bones, at, corners, marks } = model;
	const skin = new Set(model.parts.skin);
	const bone = (n: string) => bones.names.indexOf(n);
	const holder = Array.from({ length: corners }, (_, v) => {
		const start = v * 4;
		let best = start;
		for (let k = 1; k < 4; k++)
			if (bones.hold[start + k]! > bones.hold[best]!) best = start + k;
		return bones.names[bones.of[best]!]!;
	});
	const { bodySizes } = sizes({
		marks,
		count: corners,
		bone,
		holder,
		x: (v) => at[v * 3]!,
		y: (v) => at[v * 3 + 1]!,
		z: (v) => at[v * 3 + 2]!,
		joint: (n, k) => bones.at[bone(n) * 3 + k]!,
		group: (name) => (v) => name === "skin_exterior" && skin.has(v),
	});

	return bodySizes;
}
