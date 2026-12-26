import { _splitKey, resolveObjectKey } from "chart.js/helpers";

import type { DragDataState } from "../types";

/** Tells whether the data point is an object (e.g. `{ x, y }`), as opposed to a number or an array */
export function isObjectDataPoint(
	dataPoint: unknown,
): dataPoint is Record<string, unknown> {
	return (
		typeof dataPoint === "object" &&
		dataPoint !== null &&
		!Array.isArray(dataPoint)
	);
}

/**
 * Reads the value at the key of the object (a chart.js `parsing` key, e.g. `"stats.y"`) the same way chart.js does.
 */
export function getObjectKey(obj: unknown, key: string): unknown {
	return isObjectDataPoint(obj) ? resolveObjectKey(obj, key) : undefined;
}

/**
 * Returns a copy of the object with the value at the key (a chart.js `parsing` key) replaced,
 * interpreting the key like chart.js does (dots separate nested keys unless escaped as `\.`, an empty part ends the path);
 * the objects & arrays along the path are copied, so that the source object is never mutated.
 */
export function setObjectKey<T extends object>(
	obj: T,
	key: string,
	value: unknown,
): T {
	const keys = _splitKey(key);
	const emptyKeyIndex = keys.indexOf("");

	return setPath(
		obj,
		emptyKeyIndex === -1 ? keys : keys.slice(0, emptyKeyIndex),
		value,
	) as T;
}

function setPath(obj: any, [head, ...rest]: string[], value: unknown): unknown {
	if (head === undefined) return value;

	const copy = Array.isArray(obj) ? [...obj] : { ...obj };
	copy[head] = setPath(obj?.[head], rest, value);

	return copy;
}

/**
 * Returns the keys under which the object data points of the dragged dataset store their coordinates: the keys of
 * the chart.js `parsing` option, or its defaults (also for `parsing: false`, i.e. data in the internal format).
 */
export function getCoordinateKeys(state: DragDataState): string[] {
	const { xAxisKey = "x", yAxisKey = "y", key } = state.parsing || {};

	if (state.type === "radar" || state.type === "polarArea") return [key ?? "r"];
	if (state.type === "pie" || state.type === "doughnut")
		return [key ?? "value"];

	return [xAxisKey, yAxisKey];
}

/**
 * Returns the key under which object data points of a bar chart store their value
 * (the parsing key of the value axis: `yAxisKey`, or `xAxisKey` for horizontal bars).
 */
export function getValueAxisKey(state: DragDataState): string {
	const [xAxisKey, yAxisKey] = getCoordinateKeys(state);

	return state.valueAxis === "x" ? xAxisKey : yAxisKey;
}

/** Returns the value of a bar's data point (the number itself, or its value under the value axis key for objects) */
export function getBarValue(state: DragDataState, dataPoint: unknown): unknown {
	return isObjectDataPoint(dataPoint)
		? getObjectKey(dataPoint, getValueAxisKey(state))
		: dataPoint;
}
