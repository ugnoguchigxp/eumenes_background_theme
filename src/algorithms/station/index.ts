/** Railway stations, of Japan and of the West, as they were about 1900, 1950 and 1980 and as they are now: from a few values to a plan, and from that to all that there is to draw (docs/stations.md). No three.js. */
import {
	type Climb,
	escalator,
	lift,
	type Moving,
	ramp,
	stairs,
} from "../climbs";
import {
	type Built,
	built,
	type Frame,
	frame,
	joined,
	type P,
} from "../house/pieces";
import { stuffs } from "../house/stuffs";
import { borne } from "./bears";
import { crossed } from "./crossings";
import { deck, fenced, GROUND, without } from "./deck";
import { boarded, closed, sloped } from "./ends";
import type { Fitting } from "./fittings";
import { bench, cart, gated, kiosk, vending } from "./furniture";
import { LONG } from "./fittings";
import { BACK } from "./house";
import { floored, halled, housedIn } from "./house-shape";
import { hung, standing } from "./lamps";
import { looksOf, type StationPlan } from "./plan";
import { covered, edged, type Made } from "./roofs";
import { hungClock } from "./clocks";
import { departures, hanging, named, onColumn, signsOf } from "./signs";
import { track } from "./track";
import { paints } from "./values";
import { vaulted } from "./vault";
import { wall, wallsOn } from "./wall";
import { type Said, saidIn, type Worded } from "./wording";

export { planned, stationAsked, type StationPlan } from "./plan";
export { GROUND, laid, type Platform, type Rect, without } from "./deck";
export type { StationAsked } from "./styles";
export { type Fitting, type Light } from "./fittings";
export { SEAT, takes } from "./furniture";
export { APRON, GATES, type House, inHouse } from "./house";
export { gatesOf } from "./house-gates";
export { benchesIn } from "./house-shape";
export { lightOf } from "./lamps";
export { heightAt } from "./shed";
export { type Vault, vaultAt } from "./vault";
export { type Era, eras, type Land, lands, station } from "./values";
export { texts, type Worded, wordsOn } from "./wording";

/** What little use shows on paint. */
const FRESH = 0.12;
/** The iron that has been added from there on has rust coming through its paint, as much of it as it is worn. */
function weathered({ look }: Built, from: number, wear: number) {
	if (wear < FRESH) return;
	const [iron, rusty] = [stuffs.indexOf("iron"), stuffs.indexOf("rusty")];
	for (let i = from; i < look.length; i += 3)
		if (look[i] === iron) {
			look[i] = rusty;
			look[i + 1] = Math.round(255 * wear);
		}
}

/** What moves by itself, and the frame that it does so in. */
export type Moved = Moving & { in: Frame; turn: number };
/** What the clocks show. */
const HOUR = 10.15;
/** One of the things that a station is fitted out with. */
function fitted(
	out: Built,
	{ kind, x, y, z, turn, up = [0, 0], seed }: Fitting,
	{ asked, seed: name }: StationPlan,
	said: Said | undefined,
) {
	const { land, seen, lamp, paint } = asked;
	const signs = signsOf(asked);
	const f = frame([x, y, z], turn);
	const colour = paints[paint];
	switch (kind) {
		case "name":
			return named(out, f, land, signs, name, said);
		case "board":
			return named(out, f, land, signs, name, said, up);
		case "plate":
			return onColumn(out, f, land, signs, name, said);
		case "way":
			return hanging(out, f, land, signs, up, name);
		case "next":
			return departures(out, f, signs, up, name);
		case "clock":
			return hungClock(out, f, land, seen, up[0], HOUR);
		case "bench":
			return bench(out, f, land, seen, seed);
		case "vending":
			return vending(out, f, seen, seed);
		case "kiosk":
			return kiosk(out, f, seen, seed);
		case "cart":
			return cart(out, f, seed);
	}
	if (lamp === "none") return;
	if (kind === "post") standing(out, f, lamp, colour, land === "west");
	else hung(out, f, lamp, up[0], LONG[lamp], colour);
}
/** What of a stretch is left between some others. */
function parted([from, to]: P, others: readonly P[]): P[] {
	const out: P[] = [];
	let at = from;
	for (const [a, b] of others.toSorted((p, q) => p[0] - q[0])) {
		if (a > at) out.push([at, a]);
		at = Math.max(at, b);
	}
	if (to > at) out.push([at, to]);
	return out;
}
const climbs = { stairs, escalator, lift, ramp };
/** All that is built of a station, about its own middle: x along the rails, heights from the top of the rails. `lines`: what its signs say, for `wordsOn`. */
export function shaped(
	plan: StationPlan,
): Pick<Made, "shape" | "panes"> & { moves: Moved[]; lines: Worded[] } {
	const said = saidIn(plan.asked);
	const made: Made = { shape: built(), panes: built(), said };
	const moves: Moved[] = [];
	const { asked, platforms, tracks, sheds, holes, flights, seed } = plan;
	const { old, fresh } = looksOf(asked);
	for (const it of tracks) track(made.shape, it, asked.land, asked.seen, seed);
	for (const [on, platform] of platforms.entries()) {
		deck(
			made,
			platform,
			old,
			fresh,
			holes.filter((it) => it.on === on),
		);
		const { x, front, back, rails, high } = platform;
		const paint = paints[asked.paint];
		const own = plan.gaps.filter((it) => it.on === on);
		/** Where along it there is no fence. */
		const free = [...own.map((it) => it.x), ...wallsOn(sheds, on)];
		for (const it of sheds)
			if (it.on === on && it.walled)
				wall(
					made,
					platform,
					it,
					old,
					own.map((it) => it.x),
				);
		if (!rails.back) {
			for (const part of parted(x, free))
				fenced(made, frame([0, high, back + 0.12]), part, old.fence, paint);
			// (Where the house stands back from it, it goes on to the house.)
			for (const { x: ends } of plan.houses.length ? own : [])
				for (const [at, s] of [
					[ends[0] - 0.06, 1],
					[ends[1] + 0.06, -1],
				] as const)
					fenced(
						made,
						frame([at, high, back], (s * Math.PI) / 2),
						s > 0 ? [0.08, BACK - 0.08] : [0.08 - BACK, -0.08],
						old.fence,
						paint,
					);
		}
		if (!rails.front)
			for (const [a, b] of parted(x, free))
				fenced(
					made,
					frame([0, high, front - 0.12], Math.PI),
					[-b, -a],
					old.fence,
					paint,
				);
	}
	for (const [on, platform] of platforms.entries()) {
		const ramp = flights.find((it) => it.kind === "ramp" && it.on === on);
		const half = ramp && Number(ramp.asked.wide) / 2 + 0.08;
		closed(
			made,
			platform,
			old,
			paints[asked.paint],
			[asked.laid === "terminus", plan.slopes.some((it) => it.on === on)],
			ramp && [ramp.z - half!, ramp.z + half!],
		);
	}
	for (const shed of sheds) {
		const f = frame([0, platforms[shed.on]!.high, 0]);
		const first = made.shape.look.length;
		covered(made, f, shed, old);
		edged(made, f, shed);
		borne(made.shape, f, shed);
		weathered(made.shape, first, asked.wear);
	}
	if (plan.vault) {
		const first = made.shape.look.length;
		vaulted(made, frame([0, 0, 0]), plan.vault, old);
		weathered(made.shape, first, asked.wear);
	}
	// (What lies on the ground is left out where stairs go down through it.)
	const down = holes.filter((it) => it.on < 0);
	for (const it of plan.floors)
		for (const own of it.y < GROUND + 0.1 ? without(it, down) : [it])
			floored(made.shape, { ...own, y: it.y }, fresh.floor, old.wall);
	for (const it of plan.houses)
		housedIn(
			made,
			it,
			asked,
			asked.lamp === "none" ? undefined : asked.lamp,
			HOUR,
			seed,
		);
	for (const it of plan.halls) halled(made, it, asked, seed);
	for (const it of plan.slopes)
		sloped(made.shape, it, platforms[it.on]!, old, fresh);
	for (const it of plan.boards)
		boarded(
			made.shape,
			it,
			tracks,
			asked.land,
			asked.seen === "1900" || asked.seen === "1950",
		);
	crossed(made, plan, asked);
	for (const it of plan.fittings) fitted(made.shape, it, plan, said);
	for (const { on, x, z, turn, wall } of plan.doors)
		gated(
			made,
			frame([0, platforms[on]!.high, z], turn),
			turn ? [-x[1], -x[0]] : x,
			wall,
			seed,
		);
	for (const it of flights) {
		const f = frame([it.x, it.y, it.z], it.turn);
		const own: Climb =
			it.kind === "stairs" || it.kind === "ramp"
				? climbs[it.kind](it.asked, it.seed, paints[asked.paint])
				: climbs[it.kind](it.asked, it.seed);
		joined(made.shape, f, own.shape);
		joined(made.panes, f, own.panes);
		for (const part of own.moves) moves.push({ ...part, in: f, turn: it.turn });
	}
	const { shape, panes } = made;
	return { shape, panes, moves, lines: said?.lines ?? [] };
}
