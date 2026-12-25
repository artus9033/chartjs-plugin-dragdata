/**
 * Resolves the value returned by an `onDrag` / `onDragEnd` callback to the value of the dragged data point.
 *
 * The returned value replaces `value` only if it has the same shape as the data point:
 * a finite number for scalar data, an array of finite numbers of the same length for floating bars, or an object
 * with `x` / `y` of the same types as in the data point, finite if they are numbers, for object data (merged into
 * the data point, so that its other properties are kept). Any other value (e.g. a Promise) is ignored.
 *
 * @param result the value returned by the callback
 * @param value the value computed by the plugin
 * @returns the replacement value, or `value` if `result` is not a replacement
 */
export function resolveReplacementValue<T>(result: unknown, value: T): T {
	if (typeof value === "number") {
		return Number.isFinite(result) ? (result as T) : value;
	}

	if (Array.isArray(value)) {
		return Array.isArray(result) &&
			result.length === value.length &&
			result.every(Number.isFinite)
			? (result as T)
			: value;
	}

	if (
		value &&
		typeof value === "object" &&
		result &&
		typeof result === "object" &&
		// a callback that returns the data point it received replaces nothing
		result !== value &&
		(["x", "y"] as const).every((key) => {
			const replacement = (result as any)[key];

			return (
				typeof replacement === typeof (value as any)[key] &&
				(typeof replacement !== "number" || Number.isFinite(replacement))
			);
		})
	) {
		return { ...value, ...result };
	}

	return value;
}
