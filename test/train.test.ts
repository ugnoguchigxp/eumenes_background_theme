import { expect, test } from "bun:test";
import { Kind, STRIDE, walledKinds } from "../src/parts/buildings/writer";
import { buildChunk } from "../src/places/railway/city";
import { DECK, EYE } from "../src/places/railway/parts";
import { CHUNK, createRoute, landscapes } from "../src/places/railway/route";
import { EDGE, RAILS, stationAt } from "../src/places/railway/stations";
import { CRUISE, createRide, DWELL } from "../src/themes/train/ride";
import { daylight } from "../src/parts/climate/atmosphere";

test("the line's stations, rivers and tunnels follow the seed, never overlap, and the first comes soon", () => {
	const route = createRoute(42);
	const again = createRoute(42);
	const events = route.between(0, 60000);
	expect(again.between(0, 60000)).toEqual(events);
	expect(new Set(events.map((e) => e.kind))).toEqual(
		new Set(["station", "river", "tunnel"]),
	);
	expect(events[0]!.start).toBeLessThan(900);
	for (let i = 1; i < events.length; i++)
		expect(events[i]!.start - events[i - 1]!.end).toBeGreaterThanOrEqual(900);
	// Hills round a tunnel are open country; a station stands among houses.
	for (const event of events) {
		const middle = (event.start + event.end) / 2;
		if (event.kind === "tunnel")
			expect(route.urbanity(middle)).toBeLessThan(0.2);
		if (event.kind === "station")
			expect(route.urbanity(middle)).toBeGreaterThan(0.2);
	}
	expect(createRoute(43).between(0, 60000)).not.toEqual(events);
});

test("the train brakes into a station, stops at the platform's middle, waits, and pulls away to cruise", () => {
	const route = createRoute(7);
	const ride = createRide(route);
	const stop = route.nextStop(0);
	let seconds = 0;
	while (!ride.waiting && seconds < 600) {
		ride.step(1 / 30);
		seconds += 1 / 30;
		expect(ride.distance).toBeLessThanOrEqual(stop);
	}
	expect(ride.waiting).toBe(true);
	expect(ride.distance).toBe(stop);
	expect(ride.speed).toBe(0);
	for (let t = 0; t < DWELL - 0.5; t += 1 / 30) ride.step(1 / 30);
	expect(ride.distance).toBe(stop);
	for (let t = 0; t < 40; t += 1 / 30) ride.step(1 / 30);
	expect(ride.waiting).toBe(false);
	expect(ride.distance).toBeGreaterThan(stop + 200);
	expect(ride.speed).toBeCloseTo(CRUISE, 5);
	// A long pause in the page does not throw the train far down the line.
	const before = ride.distance;
	ride.step(30);
	expect(ride.distance - before).toBeLessThanOrEqual(CRUISE * 0.25 + 1e-9);
});

/** The instances of one shape as objects. */
function instances(values: Float32Array) {
	const out = [];
	for (let i = 0; i < values.length; i += STRIDE)
		out.push({
			x: values[i]!,
			y: values[i + 1]!,
			z: values[i + 2]!,
			w: values[i + 4]!,
			h: values[i + 5]!,
			d: values[i + 6]!,
			kind: values[i + 7]!,
			rgb: [values[i + 8]!, values[i + 9]!, values[i + 10]!],
		});
	return out;
}

test("a chunk is the same town each time, and the town keeps clear of rivers and the tunnel's mouth", () => {
	const route = createRoute(42);
	const events = route.between(0, 60000);
	const first = Math.floor(events[0]!.start / CHUNK);
	expect(buildChunk(route, 5)).toEqual(buildChunk(route, 5));
	let buildings = 0;
	for (const event of events.slice(0, 12)) {
		for (
			let index = Math.floor(event.start / CHUNK) - 1;
			index <= Math.floor(event.end / CHUNK) + 1;
			index++
		) {
			const chunk = buildChunk(route, index);
			for (const box of [
				...instances(chunk.box),
				...instances(chunk.cylinder),
			]) {
				if (!walledKinds.includes(box.kind)) continue;
				buildings++;
				const at = index * CHUNK + box.x;
				if (event.kind === "river")
					expect(at < event.start - 14 || at > event.end + 14).toBe(true);
				// The rows nearest the line make way for the tunnel's hill.
				if (event.kind === "tunnel" && box.z > -90)
					expect(at < event.start - 50 || at > event.end + 50).toBe(true);
			}
			// Every instance stays inside its chunk, give or take half a building.
			for (const box of instances(chunk.box))
				expect(box.x).toBeGreaterThan(-20);
		}
	}
	expect(buildings).toBeGreaterThan(0);
	expect(first).toBeGreaterThanOrEqual(0);
});

test("a tunnel has a wall with lamps, a bridge its truss", () => {
	const route = createRoute(42);
	const events = route.between(0, 60000);
	const seen = new Set<string>();
	for (const event of events) {
		const index = Math.floor((event.start + event.end) / 2 / CHUNK);
		const boxes = instances(buildChunk(route, index).box);
		if (event.kind === "station") continue;
		if (event.kind === "tunnel") {
			expect(boxes.some((b) => b.h === 26 && b.z > -5)).toBe(true);
			expect(boxes.some((b) => b.kind === Kind.lamp)).toBe(true);
		}
		if (event.kind === "river")
			expect(
				boxes.filter((b) => b.y === DECK && b.h === 7).length,
			).toBeGreaterThan(0);
		seen.add(event.kind);
		if (seen.size === 2) break;
	}
	expect(seen.size).toBe(2);
});

test("where the train stops there is a platform under a roof, with a name to read and a seat, and the town makes way for its house", () => {
	for (const landscape of landscapes)
		for (let seed = 0; seed < 8; seed++) {
			const route = createRoute(seed, landscape);
			const stop = route.nextStop(0);
			const event = route
				.between(stop - 1, stop + 1)
				.find(({ kind }) => kind === "station")!;
			const { plan, at, from, to, house } = stationAt(route, event);
			expect(stationAt(route, event).plan).toBe(plan);
			expect(from).toBeGreaterThanOrEqual(event.start);
			expect(to).toBeLessThanOrEqual(event.end);
			// One steps out of the train on the level, and all that stands there is behind the edge.
			const [platform] = plan.platforms;
			expect(Math.abs(RAILS + platform!.high - 9.05)).toBeLessThan(0.01);
			expect(EDGE + platform!.front).toBeLessThan(-2.5);
			const near = (kind: string, most: number) =>
				plan.fittings.some(
					(it) => it.kind === kind && Math.abs(at + it.x - stop) < most,
				);
			expect([landscape, seed, near("name", 7), near("bench", 8)]).toEqual([
				landscape,
				seed,
				true,
				true,
			]);
			expect(
				plan.sheds.some((it) => at + it.from < stop && at + it.to > stop),
			).toBe(true);
			if (!house) continue;
			for (
				let index = Math.floor(house.from / CHUNK);
				index * CHUNK < house.to;
				index++
			) {
				const { box, prism } = buildChunk(route, index);
				expect(
					[...instances(box), ...instances(prism)].filter((b) => {
						const x = b.x + index * CHUNK;
						return (
							x + b.w / 2 > house.from &&
							x - b.w / 2 < house.to &&
							b.z + b.d / 2 > house.back &&
							b.z < EDGE - 3
						);
					}),
				).toEqual([]);
			}
		}
}, 60_000);

test("the sky follows the local time: lit windows at night, a low warm sun in the evening, and muted colours always", () => {
	const noon = daylight(new Date(2026, 11, 18, 12, 0));
	const evening = daylight(new Date(2026, 11, 18, 16, 40));
	const night = daylight(new Date(2026, 11, 18, 22, 0));
	const summerEvening = daylight(new Date(2026, 6, 18, 18, 30));
	expect(noon.night).toBe(0);
	expect(noon.elevation).toBeGreaterThan(25);
	expect(night.night).toBe(1);
	expect(night.elevation).toBeLessThan(-10);
	expect(evening.elevation).toBeGreaterThan(-5);
	expect(evening.elevation).toBeLessThan(10);
	expect(evening.horizon[0]).toBeGreaterThan(evening.horizon[2]);
	// Days are longer in summer: at half past six the sun is still up.
	expect(summerEvening.elevation).toBeGreaterThan(0);
	// The sun rises on the window's left and sets on its right.
	expect(daylight(new Date(2026, 11, 18, 8, 0)).sun[0]).toBeLessThan(0);
	expect(daylight(new Date(2026, 11, 18, 15, 30)).sun[0]).toBeGreaterThan(0);
	// No colour is a near-primary one: the strongest channel never leaves the others far behind.
	for (const light of [noon, evening, night, summerEvening])
		for (const colour of [light.skyTop, light.horizon, light.sunColour]) {
			const high = Math.max(...colour);
			const low = Math.min(...colour);
			expect(high - low).toBeLessThan(0.48);
			expect(high).toBeLessThanOrEqual(0.97);
		}
});

test("the town is not all boxes: towers round and square, offices, flats with balconies, small tenants with signs, works and houses", () => {
	const route = createRoute(42);
	const kinds = new Set<number>();
	let round = 0;
	let roofs = 0;
	let beacons = 0;
	for (let index = 0; index < 400; index++) {
		const chunk = buildChunk(route, index);
		for (const b of instances(chunk.box)) kinds.add(b.kind);
		for (const c of instances(chunk.cylinder)) {
			kinds.add(c.kind);
			if (c.kind === Kind.glass) round++;
		}
		roofs += chunk.prism.length / STRIDE;
		beacons += instances(chunk.box).filter(
			(b) => b.kind === Kind.lamp && b.rgb[0]! > b.rgb[1]! + 0.3,
		).length;
	}
	for (const kind of [
		Kind.building,
		Kind.house,
		Kind.ribbon,
		Kind.glass,
		Kind.sign,
	])
		expect(kinds.has(kind)).toBe(true);
	expect(round).toBeGreaterThan(0);
	expect(roofs).toBeGreaterThan(50);
	expect(beacons).toBeGreaterThan(5);
});

test("the town is laid out by blocks, not by chunks: the view at eye level is as open at a chunk's edges as in its middle", () => {
	// A seed whose first 48 km pass through the city for long stretches.
	const route = createRoute(7);
	// Where a level look out of the window meets a building taller than the eye within 100 m.
	const edges = { blocked: 0, all: 0 };
	const middles = { blocked: 0, all: 0 };
	for (let index = 0; index < 600; index++) {
		const from = index * CHUNK;
		if (route.urbanity(from + CHUNK / 2) < 0.6) continue;
		const walls: { a: number; b: number }[] = [];
		for (const near of [index - 2, index - 1, index, index + 1, index + 2]) {
			const chunk = buildChunk(route, near);
			for (const b of [...instances(chunk.box), ...instances(chunk.cylinder)])
				if (walledKinds.includes(b.kind) && b.y + b.h > EYE && b.z > -100)
					walls.push({
						a: near * CHUNK + b.x - b.w / 2,
						b: near * CHUNK + b.x + b.w / 2,
					});
		}
		for (let x = 0; x < CHUNK; x += 1) {
			const at = from + x + 0.5;
			const hit = walls.some((w) => w.a <= at && w.b >= at);
			const tally = x < 4 || x >= CHUNK - 4 ? edges : middles;
			tally.all++;
			if (hit) tally.blocked++;
		}
	}
	expect(middles.all).toBeGreaterThan(2000);
	const edge = edges.blocked / edges.all;
	const middle = middles.blocked / middles.all;
	expect(middle).toBeGreaterThan(0.4);
	expect(Math.abs(edge - middle)).toBeLessThan(0.12);
}, 60_000);
