import type { ChartType } from "chart.js";

import type { ChartDataItemType } from "./ChartJSTypes";

/**
 * The DOM event of a drag.
 *
 * @group Types
 */
export type DragDataEvent = MouseEvent | TouchEvent;

/**
 * Signature of the `onDragStart`, `onDrag` and `onDragEnd` callbacks.
 *
 * @param event the mouse or touch event
 * @param datasetIndex the index of the dataset containing the dragged point
 * @param index the index of the dragged point in its dataset
 * @param value the data point: as it was before the drag in `onDragStart`, the new one in `onDrag`,
 * the final one in `onDragEnd`
 * @returns `false` cancels the drag in `onDragStart` and discards the value in `onDrag`. A data point returned from
 * `onDrag` or `onDragEnd` is stored instead of `value`
 *
 * @typeParam TType the type of the chart
 * @typeParam TResult what the callback may return: `onDrag` and `onDragEnd` may also return a data point
 *
 * @group Callbacks
 */
export type DragEventCallback<
	TType extends ChartType,
	TResult = boolean | void,
> = (
	event: DragDataEvent,
	datasetIndex: number,
	index: number,
	value: ChartDataItemType<TType>,
) => TResult;
