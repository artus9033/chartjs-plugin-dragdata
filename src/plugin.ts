/*
 * The drag gesture handling implementation in this file is based on d3-drag (https://github.com/d3/d3-drag),
 * licensed under the ISC license:
 *
 * Copyright 2010-2021 Mike Bostock
 *
 * Permission to use, copy, modify, and/or distribute this software for any purpose
 * with or without fee is hereby granted, provided that the above copyright notice
 * and this permission notice appear in all copies.
 *
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
 * REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
 * FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
 * INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
 * OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
 * TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
 * THIS SOFTWARE.
 */
import type { Plugin as ChartPlugin } from "chart.js";
import { Chart } from "chart.js";

import type { DragDataState } from "./types";
import * as util from "./util";

/**
 * The time (in ms) after a touch gesture ends during which emulated mouse events fired by
 * the browser (as a compatibility measure) are ignored, so that a single touch does not start
 * two drag gestures.
 */
const TOUCH_ENDING_MOUSE_EVENTS_SUPPRESSION_TIME_MS = 500;

/**
 * Stops the event from propagating further and prevents its default action.
 */
function suppressEvent(event: Event) {
	event.preventDefault();
	event.stopImmediatePropagation();
}

/**
 * Registers the drag listeners for the given chart, mirroring the behaviour that d3-drag used
 * to provide: mouse gestures are started on the canvas, but tracked on the window so that
 * dragging continues even when the cursor leaves the canvas; touch gestures are tracked
 * on the canvas itself. Only a single gesture (the first pointer / touch) is tracked at a time.
 *
 * @param chartInstance the chart instance to bind the listeners for
 * @param state the drag data state object of that chart
 * @returns a function that unbinds all listeners registered by this function
 */
function bindDragListeners(
	chartInstance: Chart,
	state: DragDataState,
): () => void {
	const canvas = chartInstance.canvas;

	// an OffscreenCanvas is not an element: it has no style and receives no events
	if (!canvas.style) return () => {};

	const view: (Window & typeof globalThis) | null =
		canvas.ownerDocument?.defaultView ?? null;

	// prevent the browser from scrolling / highlighting the canvas on touch devices
	const prevTouchAction = canvas.style.touchAction,
		prevTapHighlightColor = (canvas.style as any).webkitTapHighlightColor;
	canvas.style.touchAction = "none";
	(canvas.style as any).webkitTapHighlightColor = "rgba(0,0,0,0)";

	let mouseGestureActive = false,
		mouseMoved = false,
		mouseDownX = 0,
		mouseDownY = 0,
		prevUserSelect: string | undefined = undefined,
		touchEndingTimeout: ReturnType<typeof setTimeout> | undefined = undefined,
		activeTouchIdentifier: number | null = null;

	/** Prevents text selection & native drag-and-drop while a mouse gesture is active */
	function disableSelection() {
		if (!view) return;

		view.addEventListener("dragstart", suppressEvent, { capture: true });
		view.addEventListener("selectstart", suppressEvent, { capture: true });

		const root = view.document.documentElement;
		prevUserSelect = root.style.userSelect;
		root.style.userSelect = "none";
	}

	function restoreSelection() {
		if (!view) return;

		view.removeEventListener("dragstart", suppressEvent, { capture: true });
		view.removeEventListener("selectstart", suppressEvent, { capture: true });

		if (prevUserSelect !== undefined) {
			view.document.documentElement.style.userSelect = prevUserSelect;
			prevUserSelect = undefined;
		}
	}

	/** Suppresses the click event that the browser fires right after a mouse gesture that moved the cursor */
	function suppressUpcomingClick() {
		if (!view) return;

		view.addEventListener("click", suppressEvent, { capture: true });

		setTimeout(() => {
			view.removeEventListener("click", suppressEvent, { capture: true });
		}, 0);
	}

	function onMouseDown(event: MouseEvent) {
		// ignore: emulated mouse events after a touch gesture, non-primary buttons, ctrl-clicks (context menu on macOS),
		// and a mousedown while a touch gesture is still active
		if (
			touchEndingTimeout !== undefined ||
			event.ctrlKey ||
			event.button !== 0 ||
			activeTouchIdentifier !== null ||
			!view
		) {
			return;
		}

		// like d3-drag, end a gesture whose mouseup was lost, e.g. to an alert() opened by a callback
		if (mouseGestureActive) {
			endMouseGesture();
			util.dragEndCallback(event, chartInstance, state);
		}

		// like d3-drag, keep the gesture from being handled by other listeners (e.g. a draggable container)
		event.stopImmediatePropagation();

		mouseGestureActive = true;
		mouseMoved = false;
		mouseDownX = event.clientX;
		mouseDownY = event.clientY;

		view.addEventListener("mousemove", onMouseMove, { capture: true });
		view.addEventListener("mouseup", onMouseUp, { capture: true });
		disableSelection();

		util.dragStartCallback(event, chartInstance, state);
	}

	function onMouseMove(event: MouseEvent) {
		suppressEvent(event);

		if (!mouseMoved) {
			mouseMoved = event.clientX !== mouseDownX || event.clientY !== mouseDownY;
		}

		util.updateData(event, chartInstance, state);
	}

	function endMouseGesture() {
		if (!mouseGestureActive) return;

		mouseGestureActive = false;

		view?.removeEventListener("mousemove", onMouseMove, { capture: true });
		view?.removeEventListener("mouseup", onMouseUp, { capture: true });
		restoreSelection();
	}

	function onMouseUp(event: MouseEvent) {
		suppressEvent(event);

		endMouseGesture();

		if (mouseMoved) {
			suppressUpcomingClick();
		}

		util.dragEndCallback(event, chartInstance, state);
	}

	function findActiveTouch(event: TouchEvent): Touch | undefined {
		for (let i = 0; i < event.changedTouches.length; i++) {
			const touch = event.changedTouches.item(i);

			if (touch?.identifier === activeTouchIdentifier) {
				return touch;
			}
		}

		return undefined;
	}

	function onTouchStart(event: TouchEvent) {
		// only a single touch gesture is tracked at a time
		if (activeTouchIdentifier !== null || mouseGestureActive) return;

		const touch = event.changedTouches.item(0);
		if (!touch) return;

		activeTouchIdentifier = touch.identifier;
		state.touch = touch;
		event.stopImmediatePropagation();

		if (touchEndingTimeout !== undefined) {
			clearTimeout(touchEndingTimeout);
			touchEndingTimeout = undefined;
		}

		util.dragStartCallback(event, chartInstance, state);
	}

	function onTouchMove(event: TouchEvent) {
		const touch = findActiveTouch(event);
		if (activeTouchIdentifier === null || !touch) return;

		state.touch = touch;

		// prevent scrolling & other listeners from handling the event while dragging
		suppressEvent(event);

		util.updateData(event, chartInstance, state);
	}

	function endTouchGesture() {
		activeTouchIdentifier = null;
		state.touch = undefined;

		// suppress emulated mouse events following the touch gesture
		if (touchEndingTimeout !== undefined) {
			clearTimeout(touchEndingTimeout);
		}
		touchEndingTimeout = setTimeout(() => {
			touchEndingTimeout = undefined;
		}, TOUCH_ENDING_MOUSE_EVENTS_SUPPRESSION_TIME_MS);
	}

	function onTouchEnd(event: TouchEvent) {
		if (activeTouchIdentifier === null || !findActiveTouch(event)) return;

		event.stopImmediatePropagation();
		endTouchGesture();

		util.dragEndCallback(event, chartInstance, state);
	}

	canvas.addEventListener("mousedown", onMouseDown);
	canvas.addEventListener("touchstart", onTouchStart, { passive: true });
	canvas.addEventListener("touchmove", onTouchMove, { passive: false });
	canvas.addEventListener("touchend", onTouchEnd);
	canvas.addEventListener("touchcancel", onTouchEnd);

	return function unbindDragListeners() {
		canvas.removeEventListener("mousedown", onMouseDown);
		canvas.removeEventListener("touchstart", onTouchStart);
		canvas.removeEventListener("touchmove", onTouchMove);
		canvas.removeEventListener("touchend", onTouchEnd);
		canvas.removeEventListener("touchcancel", onTouchEnd);

		endMouseGesture();
		activeTouchIdentifier = null;
		state.touch = undefined;

		if (touchEndingTimeout !== undefined) {
			clearTimeout(touchEndingTimeout);
			touchEndingTimeout = undefined;
		}

		canvas.style.touchAction = prevTouchAction;
		(canvas.style as any).webkitTapHighlightColor = prevTapHighlightColor;
	};
}

/** Stores functions unbinding the drag listeners of each chart, keyed by the chart instance */
const unbindListenersStore = new WeakMap<Chart, () => void>();

const ChartJSDragDataPlugin = {
	id: "dragdata",
	statesStore: new Map<Chart["id"], DragDataState>(),
	afterInit(chartInstance) {
		const state: DragDataState = {
			curIndex: undefined,
			curDatasetIndex: undefined,
			element: null,
			eventSettings: false,
			floatingBar: false,
			initValue: 0,
			xAxisID: "",
			yAxisID: "",
			rAxisID: "",
			stacked: false,
			type: undefined,
			isDragging: false,
		};

		ChartJSDragDataPlugin.statesStore.set(chartInstance.id, state);

		unbindListenersStore.set(
			chartInstance,
			bindDragListeners(chartInstance, state),
		);
	},
	beforeEvent(chartInstance) {
		const state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id);

		if (state?.isDragging) {
			(chartInstance.tooltip as any | undefined)?.update();

			return false;
		}
	},
	beforeDestroy(chartInstance) {
		// note: the canvas is still available in beforeDestroy, but not in afterDestroy
		unbindListenersStore.get(chartInstance)?.();
		unbindListenersStore.delete(chartInstance);
	},
	afterDestroy(chartInstance) {
		ChartJSDragDataPlugin.statesStore.delete(chartInstance.id);
	},
} as const satisfies ChartPlugin & Record<string, any>;

// TODO: in a future major release, stop auto-registering the plugin and require users to manually register it
// see https://chartjs-plugin-datalabels.netlify.app/guide/getting-started.html#registration
Chart.register(ChartJSDragDataPlugin);

export default ChartJSDragDataPlugin;
