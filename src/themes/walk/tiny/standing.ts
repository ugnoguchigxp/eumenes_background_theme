/** The rooms that stand round one: they are put together before one comes to them, a little at a time, and let go after. */
import { Group, type Object3D } from "three";
import type { Household } from "../../../parts/household/load";
import { buildRoom } from "./build";
import { planRoom, roomsOf, type RoomPlan } from "./house";
import { WALL, type HouseRoad } from "./kinds";
import type { Layers, Season } from "./layout";
import type { Raised, Raiser } from "./raised";

/** Metres along the road that a room is made before one comes to it, and is kept after. */
const [AHEAD, BEHIND] = [200, 30];
/** Milliseconds of a picture that go into putting a room together. */
const TURN = 4;

/** `casters` is where what throws the sun's shadows is put. */
export function createStanding(
	raiser: Raiser,
	household: Household,
	layers: Layers,
	first: HouseRoad,
	casters: Object3D,
) {
	let road = first;
	const group = new Group().add(raiser.samples);
	const base = [0, 0] as [number, number];
	const rooms = new Map<number, Raised>();
	/** A garden laid out for another season: the old one stands in its place until this one's light is worked out. */
	let next: Raised | undefined;
	const all = () => (next ? [...rooms.values(), next] : [...rooms.values()]);
	/** The room that is being put together. */
	let making:
		| { plan: RoomPlan; season: Season; steps: ReturnType<typeof buildRoom> }
		| undefined;
	let at = 0;
	/** All is made at once for this picture. */
	let whole = false;
	let season: Season = "summer";

	function stand({
		plan: { place },
		group: room,
	}: Pick<Raised, "plan" | "group">) {
		room.position.set(place.x - base[0], place.y, place.z - base[1]);
		room.rotation.y = -place.heading - Math.PI / 2;
		room.updateMatrixWorld(true);
	}
	/** Has a room stand there from now on, in the place of what stood there. */
	function show(raised: Raised) {
		const { from } = raised.plan;
		letGo(from);
		rooms.set(from, raised);
		group.add(raised.group);
		casters.add(raised.caster);
		settle();
	}
	/** Puts the shadow of a room's things where the room stands. */
	const settle = () => {
		for (const { caster, group } of rooms.values()) {
			caster.position.copy(group.position);
			caster.rotation.copy(group.rotation);
			caster.updateMatrixWorld();
		}
	};
	const letGo = (from: number) => {
		const there = rooms.get(from);
		if (!there) return;
		group.remove(there.group);
		casters.remove(there.caster);
		there.dispose();
		rooms.delete(from);
	};
	const dropNext = () => {
		next?.dispose();
		next = undefined;
	};
	const showNext = () => {
		const there = next;
		next = undefined;
		if (there) show(there);
	};
	/** What is to be there and is not yet, or was laid out for another season. */
	function missing() {
		const wanted = roomsOf(road, at - BEHIND, at + AHEAD);
		for (const from of rooms.keys())
			if (!wanted.some((stretch) => stretch.from === from)) letGo(from);
		if (next && (!rooms.has(next.plan.from) || next.season !== season))
			dropNext();
		return wanted.find((stretch) => {
			const there = rooms.get(stretch.from);
			return (
				!there || (!next && there.plan.layout.open && there.season !== season)
			);
		});
	}
	/** Goes on putting rooms together, for so many milliseconds. */
	function make(most: number) {
		const since = performance.now();
		for (;;) {
			if (!making) {
				const stretch = missing();
				if (!stretch) return;
				const plan = planRoom(road, stretch, layers, season);
				making = { plan, season, steps: buildRoom(plan, household) };
			}
			const { value, done } = making.steps.next();
			if (done && value) {
				const { plan, season } = making;
				making = undefined;
				const raised = raiser.raise(plan, season, value);
				stand(raised);
				if (whole || !rooms.has(plan.from)) show(raised);
				else {
					dropNext();
					next = raised;
				}
			}
			if (performance.now() - since > most) return;
		}
	}
	const clear = () => {
		for (const from of rooms.keys()) letGo(from);
		dropNext();
		making = undefined;
	};

	return {
		group,
		/** All that there are, with the one that is still to take another one's place. */
		all,
		shown: () => [...rooms.values()],
		isNext: (raised: Raised) => raised === next,
		/** Has the garden that is ready take the old one's place. */
		change() {
			if (next?.mapped.done && next.glow.done) showNext();
		},
		/** The room before this one, if it is there, and the one after it. (Until that is there, a wall takes its place.) */
		beside: ({ plan: { from, to } }: Raised) =>
			[
				[...rooms.values()].find(({ plan }) => plan.to + WALL === from),
				rooms.get(to + WALL),
			] as const,
		at: (s: number) =>
			[...rooms.values()].find(
				({ plan: { from, to } }) => s >= from - WALL / 2 && s < to + WALL / 2,
			),
		along(other: HouseRoad) {
			clear();
			road = other;
		},
		/** Goes on with what lies round `here` metres along the road, or with `still` puts all of it together at once. */
		keep(here: number, still: boolean) {
			at = here;
			whole = still;
			make(whole ? Infinity : TURN);
		},
		/** In another season than the last picture's the garden is laid out anew. */
		turn(to: Season) {
			season = to;
			if (!whole) return;
			if (next?.season === season) showNext();
			make(Infinity);
		},
		rebase(x: number, z: number) {
			base[0] = x;
			base[1] = z;
			for (const room of all()) stand(room);
			settle();
		},
		dispose: clear,
	};
}
