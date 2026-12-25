import { useEffect, useEffectEvent, useId, useRef } from "react";

/** How much of something, as a number that can be written or stepped. What is no such number, or too much, is put right. */
export function Much({
	label,
	value,
	low,
	high,
	step,
	off = false,
	onChoose,
}: {
	label: string;
	value: number;
	low: number;
	high: number;
	step: number;
	off?: boolean;
	onChoose: (value: number) => void;
}) {
	const id = useId();
	const place = useRef<HTMLInputElement>(null);
	const show = () => {
		place.current!.value = String(value);
	};
	useEffect(show, [value]);
	const choose = useEffectEvent(() => {
		const written = place.current!.valueAsNumber;
		const next = Math.min(high, Math.max(low, written));
		if (Number.isNaN(next) || next === value) return show();
		onChoose(next);
	});
	useEffect(() => {
		const own = place.current!;
		// (React has only an event for each letter: this one is when somebody has done.)
		own.addEventListener("change", choose);
		return () => own.removeEventListener("change", choose);
	}, []);
	return (
		<div className="much">
			<label htmlFor={id}>{label}</label>
			<input
				ref={place}
				id={id}
				type="number"
				min={low}
				max={high}
				step={step}
				disabled={off}
				defaultValue={value}
			/>
		</div>
	);
}
