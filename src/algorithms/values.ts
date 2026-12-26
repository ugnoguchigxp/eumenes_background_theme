/**
 * What may be asked of something that is made, as a table: whoever offers it, checks what is asked for, or makes it reads
 * the same one. What is asked may come from a file, a page or a program that writes, so nothing is taken on trust.
 */
import { within } from "./limits";

/** A number that may be asked for. Metres, unless `means` says otherwise. */
export type Range = {
	means: string;
	usual: number;
	least: number;
	most: number;
	/** It counts something: there is no half of it. */
	whole?: true;
};
/** One word out of a few. */
export type Choice = { means: string; usual: string; of: readonly string[] };
export type Values = Readonly<Record<string, Range | Choice>>;
/** Any words, to be read by those who see them, and no more than so many signs of them. */
export type Text = { means: string; usual: string; longest: number };
/** The same of what may have something written on it. */
export type WordedValues = Readonly<Record<string, Range | Choice | Text>>;
export type Asked<T extends WordedValues> = {
	readonly [K in keyof T]: T[K] extends { of: readonly (infer O)[] }
		? O
		: T[K] extends { longest: number }
			? string
			: number;
};
/** What is asked by somebody who does not know what may be. */
type Given = Readonly<Record<string, unknown>>;

/**
 * Something asked for that is not to be had. `of`: the words that may stand there; `range`: how far a number may go;
 * `longest`: how many signs there may be of a text.
 */
export type Misfit = {
	name: string;
	given: unknown;
	of?: readonly string[];
	range?: readonly [least: number, most: number];
	longest?: number;
};

/** The most and the least that a value may be: each of its words, both ends of its range, or no text and the longest. */
export const endsOf = (
	own: WordedValues[string],
): readonly (string | number)[] =>
	"of" in own
		? own.of
		: "longest" in own
			? ["", "字".repeat(own.longest)]
			: [own.least, own.most];
/** The same as whoever chooses reads it. */
export const choiceOf = (own: WordedValues[string], or = ", ") =>
	"of" in own
		? own.of.join(or)
		: "longest" in own
			? `any text of up to ${own.longest} signs`
			: `${own.least} to ${own.most}`;

/** All that is asked for and is not to be had. What there is no value of that name for comes with none of the three. */
export const misfits = (values: WordedValues, asked: Given): Misfit[] =>
	Object.entries(asked).flatMap(([name, given]): Misfit[] => {
		if (!Object.hasOwn(values, name)) return [{ name, given }];
		const own = values[name]!;
		if ("of" in own)
			return own.of.includes(given as string)
				? []
				: [{ name, given, of: own.of }];
		if ("longest" in own)
			return typeof given === "string" && given.length <= own.longest
				? []
				: [{ name, given, longest: own.longest }];
		const { least, most, whole } = own;
		return typeof given === "number" &&
			given >= least &&
			given <= most &&
			(!whole || Number.isInteger(given))
			? []
			: [{ name, given, range: [least, most] }];
	});

/**
 * The nearest to what is asked for that is to be had: a number as far as it may go, whole if it counts something, a text up
 * to where it is too long, and of all else that will not do nothing.
 */
export function mended(values: WordedValues, asked: Given) {
	const wrong = new Map(misfits(values, asked).map((it) => [it.name, it]));
	return Object.fromEntries(
		Object.entries(asked).flatMap(([name, given]) => {
			const { range, longest } = wrong.get(name) ?? {};
			if (longest !== undefined && typeof given === "string")
				return [[name, given.slice(0, longest)]];
			if (range && typeof given === "number" && !Number.isNaN(given)) {
				const near = Math.min(range[1], Math.max(range[0], given));
				const { whole } = values[name] as Range;
				return [[name, whole ? Math.round(near) : near]];
			}
			return wrong.has(name) ? [] : [[name, given as number | string]];
		}),
	);
}

/** What was asked, with the usual for all the rest. The first that is not to be had stops it, and is told of by its name. */
export function understood<T extends WordedValues>(values: T, asked: Given) {
	const said = Object.fromEntries(
		Object.entries(asked).filter(([, given]) => given !== undefined),
	);
	for (const { name, given, of, range, longest } of misfits(values, said)) {
		if (longest !== undefined)
			throw new RangeError(
				typeof given === "string"
					? `${name} has no more than ${longest} signs, not ${given.length}`
					: `${name} is a text, not ${String(given)}`,
			);
		if (range) {
			within(name, given as number, ...range);
			throw new RangeError(`${name} is a whole number, not ${given}`);
		}
		throw new RangeError(
			of
				? `${name} is one of ${of.join(", ")}, not ${String(given)}`
				: `no value is called ${name}: there are ${Object.keys(values).join(", ")}`,
		);
	}
	return Object.fromEntries(
		Object.entries(values).map(([name, { usual }]) => [
			name,
			said[name] ?? usual,
		]),
	) as Asked<T>;
}
