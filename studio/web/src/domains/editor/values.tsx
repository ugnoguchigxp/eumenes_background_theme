/** What is asked for in numbers and words, each of which may be left as it is. */
import { useState } from "react";
import { type Choice, type registered, valueOf, wordOf } from "@shared/play";
import { Choose } from "../../components/ui/choose";

type Asked = Readonly<Record<string, string | number>>;
type Values = NonNullable<(typeof registered.props)[string]["values"]>;
const anywhere = {
	valueOf,
	wordOf: (_: string, word: string) => wordOf(word),
};
/** What may be asked of a thing, of a spell or of a stage: how large it is, and what it is like. */
export function Values({
	of = {},
	values = {},
	called = anywhere,
	onAsk,
}: {
	of: Values | undefined;
	values: Asked | undefined;
	/** What people read of them, if what they are asked of has names of its own for them. */
	called?: typeof anywhere;
	/** With all that is asked for now; nothing, if all is left as it is. */
	onAsk: (values: Asked | undefined) => void;
}) {
	const set = (name: string, value: Asked[string] | undefined) => {
		const { [name]: _, ...others } = values;
		const next = value === undefined ? others : { ...others, [name]: value };
		onAsk(Object.keys(next).length ? next : undefined);
	};
	return Object.entries(of).map(([name, value]) => {
		const label = called.valueOf(name);
		const asked = values[name];
		if ("longest" in value)
			return (
				<Text
					key={name}
					label={label}
					longest={value.longest}
					value={String(asked ?? value.usual)}
					onChoose={(text) =>
						set(name, text === value.usual ? undefined : text)
					}
				/>
			);
		return "of" in value ? (
			<Choose
				key={name}
				label={label}
				value={String(asked ?? value.usual)}
				options={value.of.map((word) => ({
					value: word,
					label: called.wordOf(name, word),
				}))}
				onChoose={(word) => set(name, word === value.usual ? undefined : word)}
			/>
		) : (
			<Amount
				key={name}
				choice={{
					low: value.least,
					high: value.most,
					step: value.whole ? 1 : 0.005,
				}}
				label={label}
				usual={value.usual}
				value={asked}
				onChoose={(much) => set(name, much as number | undefined)}
			/>
		);
	});
}

/** Any words: what they are on is made anew only when one is done with them. */
function Text({
	label,
	longest,
	value,
	onChoose,
}: {
	label: string;
	longest: number;
	value: string;
	onChoose: (value: string) => void;
}) {
	const [typed, type] = useState<string>();
	return (
		<label className="field">
			{label}
			<textarea
				rows={3}
				maxLength={longest}
				value={typed ?? value}
				onChange={(event) => type(event.target.value)}
				onBlur={() => {
					type(undefined);
					if (typed !== undefined && typed !== value) onChoose(typed);
				}}
			/>
		</label>
	);
}

const middle = (low: number, high: number, step: number) =>
	Number((Math.round((low + high) / 2 / step) * step).toFixed(3));

export function Amount({
	choice: { low, high, step },
	label,
	usual,
	value,
	onChoose,
}: {
	choice: Pick<Extract<Choice, { low: number }>, "low" | "high" | "step">;
	label: string;
	/** What it is if nothing is asked; without it, whoever makes them chooses. */
	usual?: number;
	value: unknown;
	onChoose: (value: unknown) => void;
}) {
	const asked = typeof value === "number";
	const left = usual ?? middle(low, high, step);
	/** While it is being moved: whoever it is about is made anew only when it is let go. */
	const [moved, move] = useState<number>();
	const settle = () => {
		move(undefined);
		if (moved !== undefined && moved !== value) onChoose(moved);
	};
	return (
		<div className="field range">
			<label>
				<input
					type="checkbox"
					checked={asked}
					onChange={(event) =>
						onChoose(event.target.checked ? left : undefined)
					}
				/>
				{label}
			</label>
			<input
				type="range"
				aria-label={`${label}の値`}
				min={low}
				max={high}
				step={step}
				disabled={!asked}
				value={moved ?? (asked ? value : left)}
				onChange={(event) => move(Number(event.target.value))}
				onPointerUp={settle}
				onKeyUp={settle}
				onBlur={settle}
			/>
			<output>
				{asked
					? (moved ?? value)
					: usual === undefined
						? "おまかせ"
						: `ふつう（${usual}）`}
			</output>
		</div>
	);
}
