/** With which voice somebody speaks, how fast and how high. */
import { voices, type Work } from "@shared/play";
import { Choose } from "../../components/ui/choose";
import { Much } from "../../components/ui/much";

type Voice = NonNullable<Work["cast"][number]["voice"]>;
const NONE = "";

export function Speaking({
	whose = "",
	value,
	onChoose,
}: {
	/** Said before each of the fields, where there are those of somebody else too. */
	whose?: string;
	value: Voice | undefined;
	/** Nothing, if they are to be silent. */
	onChoose: (voice: Voice | null) => void;
}) {
	const { pace = 1, high = 1 } = value ?? {};
	/** (Nothing is said of what is as usual.) */
	const set = (next: { pace?: number; high?: number }) => {
		const all = { pace, high, ...next };
		onChoose({
			name: value!.name,
			...(all.pace !== 1 && { pace: all.pace }),
			...(all.high !== 1 && { high: all.high }),
		});
	};
	return (
		<>
			<Choose
				label={`${whose}声`}
				value={value?.name ?? NONE}
				options={[
					{ value: NONE, label: "声なし" },
					...Object.entries(voices).flatMap(([name, { label, former }]) =>
						former && name !== value?.name ? [] : [{ value: name, label }],
					),
				]}
				onChoose={(name) => onChoose(name === NONE ? null : { ...value, name })}
			/>
			{value && (
				<div className="pair">
					<Much
						label={`${whose}話す速さ（倍）`}
						value={pace}
						low={0.6}
						high={1.6}
						step={0.02}
						onChoose={(pace) => set({ pace })}
					/>
					<Much
						label={`${whose}声の高さ（倍）`}
						value={high}
						low={0.7}
						high={1.4}
						step={0.02}
						onChoose={(high) => set({ high })}
					/>
				</div>
			)}
		</>
	);
}
