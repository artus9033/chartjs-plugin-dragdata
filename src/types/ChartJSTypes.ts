import type { ChartType, DefaultDataPoint } from "chart.js";

/**
 * A data point of a chart of type `TType` (`"line"`, `"bar"`, ...):
 * a `number`, an object such as `{ x, y }` or, for floating bars, a `[start, end]` array.
 *
 * @group Types
 */
export type ChartDataItemType<TType extends ChartType> =
	DefaultDataPoint<TType>[0];
