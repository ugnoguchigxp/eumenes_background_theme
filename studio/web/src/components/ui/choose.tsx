import { useId } from "react";

export type Option = { value: string; label: string };

/** One of several, under its name. A value that is none of them is shown as what it is, and may stay. */
export function Choose({
	label,
	value,
	options,
	onChoose,
	hidden = false,
}: {
	label: string;
	value: string;
	options: readonly Option[];
	onChoose: (value: string) => void;
	/** The name is there for those who cannot see what it belongs to. */
	hidden?: boolean;
}) {
	const id = useId();
	const known = options.some((option) => option.value === value);
	return (
		<div className="field">
			<label htmlFor={id} className={hidden ? "sr-only" : undefined}>
				{label}
			</label>
			<select
				id={id}
				value={value}
				onChange={(event) => onChoose(event.target.value)}
			>
				{!known && (
					<option value={value}>
						{value ? `${value}（ここには無い）` : "選んでください"}
					</option>
				)}
				{options.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
		</div>
	);
}
