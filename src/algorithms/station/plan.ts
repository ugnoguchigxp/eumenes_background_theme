/** Where all of a station stands: from a few values to numbers and names alone, which may be changed by hand before it is built. */
import { seeded } from "../limits";
import type { P } from "../house/pieces";
import { understood } from "../values";
import type { Platform, Rect } from "./deck";
import { type Boards, endsOf, type Slope } from "./ends";
import { type Crossing, exitsOf, type Flight, type Lane } from "./exits";
import { type Fitted, fittedOut } from "./fittings";
import { housed, type Housed } from "./house";
import { partOf, type Shed, shedOf } from "./shed";
import {
	goingWith,
	type Lasting,
	lasting,
	type Renewed,
	renewed,
	type StationAsked,
	usualOf,
	type Tell,
} from "./styles";
import { APART, BESIDE, type Track } from "./track";
import { type Era, eras, station } from "./values";
import { type Vault, vaultOf } from "./vault";

export type StationPlan = {
	asked: StationAsked;
	seed: number;
	/** From the front to the back: seen from +z the first one is the nearest. */
	platforms: readonly Platform[];
	tracks: readonly Track[];
	/** The roofs, each with the platform that it stands on. */
	sheds: readonly (Shed & { on: number })[];
	/** One great roof over all of them and the rails. */
	vault?: Vault;
	/** Places in a platform's floor where one goes down. */
	holes: readonly (Rect & { on: number })[];
	/** The ways up and down (../climbs), those of them that go side by side, and what they lead to. */
	flights: readonly Flight[];
	lanes: readonly Lane[];
	crossings: readonly Crossing[];
	/** The ends where one walks down to the rails, and over them. */
	slopes: readonly Slope[];
	boards: readonly Boards[];
	/** Signs, lamps, clocks, benches and what is sold, the light of the lamps, and what keeps one from the rails. */
	fittings: Fitted["fittings"];
	lights: Fitted["lights"];
	doors: Fitted["doors"];
	/** Its house, the floors beside the platforms, what the fence leaves out for them, and the steps down to the street. */
	houses: Housed["houses"];
	halls: Housed["halls"];
	floors: Housed["floors"];
	gaps: Housed["gaps"];
	/** What was asked for and is made another way, or not at all. */
	told: readonly {
		what: keyof StationAsked;
		why: string;
		there?: string | number;
	}[];
};
/** How the parts look that are of its two times. */
export const looksOf = ({
	land,
	built,
	seen,
}: StationAsked): { old: Lasting; fresh: Renewed } => ({
	old: lasting[land][built],
	fresh: renewed[land][seen],
});

/** What is asked, with what is usual for such a station for all the rest. */
export function stationAsked(
	given: Readonly<Record<string, unknown>>,
): StationAsked & { early: boolean } {
	const first = understood(station, given);
	const built =
		given.built === undefined
			? ((given.seen as Era) ?? first.built)
			: first.built;
	const wanted = given.seen === undefined ? built : first.seen;
	// (Nobody sees it before it is there.)
	const early = eras.indexOf(wanted) < eras.indexOf(built);
	const seen = early ? built : wanted;
	const { land, size, laid } = first;
	return {
		...understood(station, {
			...goingWith(given, usualOf(land, built, seen, size, laid), laid),
			...given,
			land,
			built,
			seen,
		}),
		early,
	};
}

/** Where the platforms and the rails lie, one behind the other. */
function lanes(
	{ laid, tracks, wide, long, land, high }: StationAsked,
	was: number,
) {
	const beside = BESIDE[land];
	const x: P = [-long / 2, long / 2];
	const platforms: Platform[] = [];
	const rails: Track[] = [];
	const stops = laid === "terminus";
	const platform = (front: number, before: boolean, behind: boolean) => {
		platforms.push({
			x,
			front,
			back: front - wide,
			rails: { front: before, back: behind },
			high,
			was: Math.min(was, high),
		});
		return front - wide;
	};
	const lay = (z: number) =>
		rails.push({ z, x: [x[0] - (stops ? 0 : 12), x[1] + 12], stops });
	if (laid === "side" || laid === "facing") {
		let z = beside;
		for (let k = 0; k < tracks; k++, z += APART) lay(z);
		const far = z - APART + beside;
		if (laid === "facing") platform(far + wide, false, true);
		platform(0, true, false);
		return { platforms, tracks: rails };
	}
	lay(beside);
	let front = 0;
	for (let left = tracks - 1; ;) {
		const back = platform(front, true, left > 0);
		if (left > 0) lay(back - beside);
		left--;
		if (left <= 0) break;
		lay(back - beside - APART);
		left--;
		front = back - 2 * beside - APART;
	}
	return { platforms, tracks: rails };
}

/** The plan of a station. The same values and seed make the same; what may not be asked stops it (../values.ts). */
export function planned(
	given: Readonly<Record<string, unknown>>,
	seed: number,
): StationPlan {
	seeded(seed);
	const { early, ...asked } = stationAsked(given);
	const told: StationPlan["told"][number][] = [];
	const tell: Tell = (what, why, there) => {
		if (!told.some((it) => it.what === what && it.why === why))
			told.push({ what, why, ...(there !== undefined && { there }) });
	};
	if (early) tell("seen", "nobody sees it before it is built", asked.seen);
	const { old } = looksOf(asked);
	const { platforms, tracks } = lanes(asked, old.high);
	const { cleared, flights, ...exits } = exitsOf(
		asked,
		platforms,
		tracks,
		seed,
		tell,
	);
	const { ramps, ...ends } = endsOf(
		asked,
		platforms,
		tracks,
		seed,
		tell,
		// (One bridge is of no use to whoever stands on a platform that it has no stairs to.)
		platforms.every((_, on) => exits.lanes.some((it) => it.on === on)),
	);
	const { steps, ...home } = housed(
		asked,
		platforms,
		tracks,
		exits,
		ends.boards,
		seed,
		tell,
	);
	const vault =
		asked.roof === "hall"
			? vaultOf(
					asked,
					old,
					platforms,
					tracks,
					{ ...exits, ...home },
					seed,
					tell,
				)
			: undefined;
	// (What one goes up to the bridge by, outside of that, has a roof of the usual kind; so has all else if there is none.)
	const usual: StationAsked =
		asked.roof === "hall" ? { ...asked, roof: "gable" } : asked;
	const bare = (x: P) =>
		!vault || x[1] < vault.xs[0]! + 0.5 || x[0] > vault.xs.at(-1)! - 0.5;
	const sheds: (Shed & { on: number })[] = [];
	for (const [on, platform] of platforms.entries()) {
		const half = (asked.covered * asked.long) / 2;
		const whole = shedOf(
			usual,
			old,
			platform,
			[-half, half],
			seed * 7 + on,
			tell,
		);
		if (!whole) continue;
		let from = -half;
		const own = cleared
			.filter((it) => it.on === on)
			.toSorted((a, b) => a.x[0] - b.x[0]);
		const add = (x: P, by?: P) => {
			const part = (by || !vault) && bare(x) && partOf(whole, old, x, by);
			if (part) sheds.push({ ...part, on });
		};
		for (const { x, by, always } of own) {
			add([from, Math.min(half, x[0])]);
			// (Over stairs that go down there is a roof wherever they are.)
			if (by)
				add(
					always
						? [Math.max(from, x[0]), x[1]]
						: [Math.max(from, x[0], -half), Math.min(half, x[1])],
					by,
				);
			from = Math.max(from, x[1]);
		}
		add([from, half]);
	}
	// (So far out that nobody walks round the rails' own ends.)
	const out = Math.max(0, ...ends.boards.map(({ x }) => x[1])) + 6;
	return {
		asked,
		seed,
		platforms,
		tracks: tracks.map((it) => ({
			...it,
			x: [it.x[0], Math.max(it.x[1], out)],
		})),
		sheds: sheds.map((it) => ({
			...it,
			joins: [
				sheds.some(({ on, to }) => on === it.on && to === it.from),
				sheds.some(({ on, from }) => on === it.on && from === it.to),
			] as const,
		})),
		...(vault && { vault }),
		...exits,
		...ends,
		...home,
		...fittedOut(
			asked,
			platforms,
			sheds,
			cleared,
			{ ...exits, ...home },
			seed,
			tell,
		),
		flights: [...flights, ...ramps, ...steps],
		told,
	};
}
