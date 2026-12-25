/** What is asked for in numbers and words, each of which may be left as it is. */
import { useState } from "react";
import { type Choice, type registered, valueOf, wordOf } from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { useEditor } from "./context";

type Asked = Readonly<Record<string, string | number>>;
type Values = NonNullable<(typeof registered.props)[string]["values"]>;
/** What may be asked of a thing or of a spell: how large it is, and what it is like. */
export function Values({
	of = {},
	it: { id, values = {} },
}: {
	of: Values | undefined;
	it: { id: string; values?: Asked | undefined };
}) {
	const { session } = useEditor();
	const set = (name: string, value: Asked[string] | undefined) => {
		const { [name]: _, ...others } = values;
		const next = value === undefined ? others : { ...others, [name]: value };
		const none = !Object.keys(next).length;
		session.edit([{ op: "change", id, set: { values: none ? null : next } }]);
	};
	return Object.entries(of).map(([name, value]) => {
		const label = valueOf(name);
		const asked = values[name];
		return "of" in value ? (
			<Choose
				key={name}
				label={label}
				value={String(asked ?? value.usual)}
				options={value.of.map((word) => ({ value: word, label: wordOf(word) }))}
				onChoose={(word) => set(name, word === value.usual ? undefined : word)}
			/>
		) : (
			<Amount
				key={name}
				choice={{ low: value.least, high: value.most, step: 0.005 }}
				label={label}
				usual={value.usual}
				value={asked}
				onChoose={(much) => set(name, much as number | undefined)}
			/>
		);
	});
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
