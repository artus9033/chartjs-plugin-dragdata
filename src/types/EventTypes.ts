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

/**
 * Signature of the `onBoundaryDragStart`, `onBoundaryDrag` and `onBoundaryDragEnd` callbacks of polar area charts.
 *
 * @param event the mouse or touch event
 * @param datasetIndex the index of the dataset whose boundary is dragged
 * @param leftIndex the index of the segment that ends at the boundary
 * @param rightIndex the index of the segment that starts at the boundary, clockwise of it
 * @param angles the angles of the two segments, `[left, right]`, in degrees: as they were before the drag in
 * `onBoundaryDragStart`, the new ones in `onBoundaryDrag`, the final ones in `onBoundaryDragEnd`
 * @returns `false` cancels the drag in `onBoundaryDragStart` and discards the angles in `onBoundaryDrag`
 *
 * @group Callbacks
 */
export type BoundaryDragEventCallback = (
	event: DragDataEvent,
	datasetIndex: number,
	leftIndex: number,
	rightIndex: number,
	angles: [number, number],
) => boolean | void;
