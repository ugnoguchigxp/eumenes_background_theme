/** Somebody casts a spell: their hand is right behind it or under it while it gathers, however they are built. */
import { expect, test } from "bun:test";
import { Vector3 } from "three";
import { gathersAt } from "../src/player/spells";
import { palmOf, placed } from "./acting.fixture";
import {
	middleOf,
	offGrip,
	pairs,
	PICTURE,
	played,
	things,
} from "./acting-two.fixture";

const SIDES = ["left", "right"] as const;
/** Seconds after which the hand is where it has to be, and before it lets go at which it thrusts. */
const [UP, THRUSTS] = [0.62, 0.11];
/** By fives, as the other tests of pairs are. */
test.each([0, 5, 10, 15])(
	"the free hand is behind a spell that is cast at somebody, under one that is not, and no wrist leaps, from the pair %i on",
	(first) => {
		const found: string[] = [];
		for (const [i, pair] of pairs.slice(first, first + 5).entries()) {
			const how = "fire";
			const s = played(
				pair,
				[
					{ do: "cast", who: "one", how, on: "two" },
					{ do: "pickUp", who: "two", what: "mug" },
					{ do: "cast", who: "two", how, on: "one" },
					{ do: "cast", who: "two", how },
				],
				{ one: "here", two: "there", mug: "there" },
			);
			const all = (["one", "two"] as const).flatMap((id) =>
				s.moves
					.get(id)!
					.moves.flatMap((it) => (it.act === "cast" ? [{ ...it, id }] : [])),
			);
			expect(all.map(({ id, on }) => [id, on])).toEqual([
				["one", "two"],
				["two", "one"],
				["two", undefined],
			]);
			for (const { id, on, from, to } of all) {
				const say = (what: string) =>
					found.push(`${first + i} ${id} at ${on}: ${what}`);
				// (What they hold is in their right hand.)
				const own = id === "one" ? "right" : "left";
				const palms = SIDES.map((side) => palmOf(s.cast[id], side));
				const { up, ahead } = gathersAt({ on }, s.cast[id].built.eyes);
				let last: Vector3[] | undefined;
				let pushed = -Infinity;
				let leap = 0;
				for (let second = from; second < to; second += PICTURE) {
					const { now, acted } = s.at(id, second);
					const body = placed(s.cast[id], acted);
					const [left, right] = palms.map((it) => middleOf(body.shape(it)));
					const palm = own === "left" ? left! : right!;
					const [sin, cos] = [Math.sin(now.yaw), Math.cos(now.yaw)];
					const it = new Vector3(
						now.at[0] + sin * ahead,
						up,
						now.at[1] + cos * ahead,
					);
					const to = it.clone().sub(palm);
					const before = to.x * sin + to.z * cos;
					const { since, long, leaves } = now.cast!;
					if (since > UP && since < (on ? leaves - THRUSTS : long - 1)) {
						const far = to.length();
						if (!(far > 0.1 && far < 0.32)) say(`it is ${far} from the palm`);
						if (!((on ? before : to.y) > 0.08))
							say("it is not before the palm");
					}
					if (on && since > leaves) pushed = Math.max(pushed, -before);
					if (now.holds) {
						const { grips } = things.mug;
						const off = offGrip(
							grips,
							now.turned,
							"right",
							right!,
							acted.holds!,
						);
						if (!(off! < 0.01)) say(`the other hand is ${off} off the mug`);
					}
					const wrists = SIDES.map((side) => body.joint(`${side}_hand`));
					for (const [k, wrist] of wrists.entries())
						leap = Math.max(leap, last ? wrist.distanceTo(last[k]!) : 0);
					last = wrists;
				}
				// (After it has gone their hand is about where it was.)
				if (on && !(pushed > -0.12))
					say(`the hand goes only ${pushed} after it`);
				if (!(leap < 0.13)) say(`a wrist goes ${leap}`);
			}
		}
		expect([...new Set(found)].slice(0, 12)).toEqual([]);
	},
);
