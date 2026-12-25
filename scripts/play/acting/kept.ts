/** What follows from a way or a lift as a whole is worked out once, and kept with it. */
export function kept<K extends object, T>(
	all: WeakMap<K, T>,
	key: K,
	make: () => T,
): T {
	const old = all.get(key) ?? make();
	all.set(key, old);
	return old;
}
