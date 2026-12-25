import { useEffect, useLayoutEffect, useRef, useState } from "react";

/**
 * Moves the keyboard to an element, by its id, once what was done is on the page: an element that is moved loses it,
 * and one that goes takes it along.
 */
export function useFocusNext(): (id: string) => void {
	// (Another each time that it is asked for, though it be to the same element.)
	const [next, setNext] = useState<{ id: string }>();
	useEffect(() => {
		if (next) document.getElementById(next.id)?.focus();
	}, [next]);
	return (id) => setNext({ id });
}

/**
 * Keeps the keyboard with the part that it is at when that gets another id: another part has the old one now, and
 * whoever is writing would go on in that. (Elements that a part has are called after it: "words-e12".)
 */
export function useFocusFollows(names: ReadonlyMap<string, string> = none) {
	// (Seen before the page changes: an element that goes takes the keyboard along.)
	const from = document.activeElement;
	const known = useRef(names);
	useLayoutEffect(() => {
		// (Once for each time that there are new ones: whoever goes to the other part later means it.)
		if (known.current === names) return;
		known.current = names;
		const [, what, id] = /^(.+-)([^-]+)$/.exec(from?.id ?? "") ?? [];
		const now = id !== undefined && names.get(id);
		const to = now && document.getElementById(`${what}${now}`);
		if (!to) return;
		to.focus();
		if (isWritten(from) && isWritten(to) && from.selectionStart !== null)
			to.setSelectionRange(from.selectionStart, from.selectionEnd);
	}, [from, names]);
}
const none = new Map<string, string>();
const isWritten = (it: Element | null) =>
	it instanceof HTMLInputElement || it instanceof HTMLTextAreaElement;
