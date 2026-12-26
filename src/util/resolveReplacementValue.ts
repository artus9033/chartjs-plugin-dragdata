import { getObjectKey, isObjectDataPoint } from "./objectKey";

/**
 * Resolves the value returned by an `onDrag` / `onDragEnd` callback to the value of the dragged data point.
 *
 * The returned value replaces `value` only if it has the same shape as the data point:
 * a finite number for scalar data, an array of finite numbers of the same length for floating bars, or an object
 * with coordinates of the same types as in the data point for object data, each a finite number or such an array
 * if it is one in the data point (merged into the data point, so that its other properties are kept).
 * Any other value (e.g. a Promise) is ignored.
 *
 * @param result the value returned by the callback
 * @param value the value computed by the plugin
 * @param coordinateKeys the keys of the coordinates of object data points (see `getCoordinateKeys`)
 * @returns the replacement value, or `value` if `result` is not a replacement
 */
export function resolveReplacementValue<T>(
	result: unknown,
	value: T,
	coordinateKeys: string[],
): T {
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
		isObjectDataPoint(value) &&
		isObjectDataPoint(result) &&
		// a callback that returns the data point it received replaces nothing
		result !== value &&
		coordinateKeys.every((key) => {
			const coordinate = getObjectKey(value, key),
				replacement = getObjectKey(result, key);

			// numbers & floating bars follow the rules above
			return typeof coordinate === "number" || Array.isArray(coordinate)
				? resolveReplacementValue(replacement, coordinate, []) === replacement
				: typeof replacement === typeof coordinate;
		})
	) {
		return { ...value, ...result };
	}

	return value;
}
