import { wrong, type Fault, type NameOf } from "@shared/play";
import { useEditing, useEditor } from "./context";

/** What putting it right does. */
const labels: Partial<Record<Fault["kind"], string>> = {
	version: "今の版に替える",
	missing: "使える値に直す",
	word: "使える値に直す",
	range: "使える値に直す",
};

/** What is wrong with one part of the work, with a way to put it right where that is plain. */
export function Faults({ of, nameOf }: { of: string; nameOf: NameOf }) {
	const { session } = useEditor();
	const { judged } = useEditing();
	const faults = judged.faults.filter((fault: Fault) => fault.of === of);
	if (!faults.length) return null;
	return (
		<ul className="faults">
			{faults.map((fault, i) => (
				<li key={`${i} ${fault.why}`}>
					{wrong(fault, nameOf)}
					{fault.fix && (
						<button type="button" onClick={() => session.edit(fault.fix!)}>
							{labels[fault.kind] ?? "「歩く」を足して直す"}
						</button>
					)}
				</li>
			))}
		</ul>
	);
}
