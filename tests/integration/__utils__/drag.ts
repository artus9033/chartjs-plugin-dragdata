/// <reference types="vitest/jsdom" />
import { fireEvent } from "@testing-library/dom";

import type { Chart as TChart } from "chart.js";

/** any chart, regardless of its type & data */
type Chart = TChart<any, any, any>;

/** a convenient canvas size (in pixels) for non-responsive test charts; large enough for pixel-accurate dragging */
export const CHART_CANVAS_SIZE_PX = 400;

/** Identifies a single data point: its dataset index & its index inside that dataset */
export type DataPointLocator = { datasetIndex: number; index: number };

/** A drag target given in chart values; an omitted coordinate means "keep the cursor where the point is" */
export type DragTarget = { x?: number; y?: number };

/**
 * jsdom does not lay out elements, so `getBoundingClientRect()` returns a 0x0 rect for every element.
 * Chart.js uses that rect to translate the cursor position of mouse events to canvas pixels,
 * so we stub it with a rect positioned at (0, 0) & matching the chart's size.
 *
 * Use non-responsive charts (`options.responsive: false`) so that their size is not 0x0 as well.
 */
export function makeCanvasMeasurable(chart: Chart) {
	const { width, height } = chart;

	chart.canvas.getBoundingClientRect = () =>
		({
			x: 0,
			y: 0,
			left: 0,
			top: 0,
			right: width,
			bottom: height,
			width,
			height,
			toJSON() {},
		}) as DOMRect;
}

/** Returns the position of the data point's element on the canvas, in pixels */
export function getDataPointPixelPosition(
	chart: Chart,
	{ datasetIndex, index }: DataPointLocator,
) {
	const { x, y } = chart.getDatasetMeta(datasetIndex).data[index];

	return { x, y };
}

/**
 * Simulates the user dragging a data point with the mouse: presses the mouse button over the point,
 * moves the cursor to `target` (given in chart values) & releases the button.
 *
 * The events are dispatched the way a browser would: `mousedown` on the canvas, `mousemove` & `mouseup`
 * on the window (as the cursor may leave the canvas during a drag).
 *
 * @param chart the chart, which must have been made measurable with {@link makeCanvasMeasurable}
 * @param point the dragged data point
 * @param target the drag destination in chart values, e.g. `{ y: 15 }` to drag the point vertically to y = 15
 * @param options.moves the number of intermediate `mousemove` events to dispatch (at least 1)
 */
export function dragDataPoint(
	chart: Chart,
	point: DataPointLocator,
	target: DragTarget,
	{ moves = 1 }: { moves?: number } = {},
) {
	const start = getDataPointPixelPosition(chart, point);
	const end = {
		x:
			target.x === undefined
				? start.x
				: chart.scales.x.getPixelForValue(target.x),
		y:
			target.y === undefined
				? start.y
				: chart.scales.y.getPixelForValue(target.y),
	};

	dragBetweenPixels(chart, start, end, { moves });
}

/**
 * Simulates a mouse drag between two positions on the canvas, given in canvas pixels.
 * @see dragDataPoint for dragging a data point to a position given in chart values
 */
export function dragBetweenPixels(
	chart: Chart,
	start: { x: number; y: number },
	end: { x: number; y: number },
	{ moves = 1 }: { moves?: number } = {},
) {
	dragThroughPixels(chart, [
		start,
		...Array.from({ length: moves }, (_, step) => ({
			x: start.x + ((end.x - start.x) * (step + 1)) / moves,
			y: start.y + ((end.y - start.y) * (step + 1)) / moves,
		})),
	]);
}

/**
 * Simulates a mouse drag along a path on the canvas (given in canvas pixels): presses the mouse button
 * at the first position, moves the cursor to each of the next positions & releases the button at the last one.
 */
export function dragThroughPixels(
	chart: Chart,
	[start, ...path]: { x: number; y: number }[],
) {
	const mouseEventInit = ({ x, y }: { x: number; y: number }) => ({
		clientX: x,
		clientY: y,
		button: 0,
		bubbles: true,
		cancelable: true,
		// the Window instance (the plugin listens to it for moves): in Vitest's jsdom environment the global `window` is not one
		view: jsdom.window,
	});

	fireEvent.mouseDown(chart.canvas, mouseEventInit(start));

	for (const position of path) {
		fireEvent.mouseMove(window, mouseEventInit(position));
	}

	fireEvent.mouseUp(window, mouseEventInit(path[path.length - 1] ?? start));
}

/**
 * Dispatches a touch event on the canvas of the chart. jsdom does not implement the Touch constructor,
 * so the touches are plain objects.
 *
 * @param changedTouch the finger that the event is about, in canvas pixels
 * @param otherTouches the other fingers on the screen, listed before it in `touches`
 */
export function fireTouchEvent(
	chart: Chart,
	type: "touchstart" | "touchmove" | "touchend",
	changedTouch: { identifier: number; x: number; y: number },
	otherTouches: { identifier: number; x: number; y: number }[] = [],
) {
	const toTouch = ({ identifier, x, y }: typeof changedTouch) => ({
		identifier,
		clientX: x,
		clientY: y,
		target: chart.canvas,
	});
	const toTouchList = (touches: ReturnType<typeof toTouch>[]) =>
		Object.assign(touches, { item: (i: number) => touches[i] ?? null });

	const event = new Event(type, { bubbles: true, cancelable: true });
	Object.defineProperty(event, "changedTouches", {
		value: toTouchList([toTouch(changedTouch)]),
	});
	Object.defineProperty(event, "touches", {
		value: toTouchList([
			...otherTouches.map(toTouch),
			...(type === "touchend" ? [] : [toTouch(changedTouch)]),
		]),
	});

	chart.canvas.dispatchEvent(event);
}
