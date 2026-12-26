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
import type { Chart, Plugin as ChartPlugin } from "chart.js";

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

	/**
	 * Pointer events precede the mouse & touch events of a press, and listeners to them (e.g. Hammer.js, with which
	 * chartjs-plugin-zoom pans & pinches) would start a gesture of their own before the drag does: withhold the
	 * presses that grab a data point from them, and those of further pointers during a drag.
	 */
	function onPointerDown(event: PointerEvent) {
		if (event.button !== 0 || event.ctrlKey) return;

		const dragging = mouseGestureActive || activeTouchIdentifier !== null;

		if (!dragging) util.dragStartCallback(event, chartInstance, state, true);
		if (state.element) event.stopImmediatePropagation();
		if (!dragging) {
			state.element = null;
			state.boundaryDrag = undefined;
		}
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

		util.dragStartCallback(event, chartInstance, state);

		// if no data point was grabbed, the gesture is not ours: let other listeners (e.g. chartjs-plugin-zoom) handle it
		if (!state.element) return;

		// like d3-drag, keep the gesture from being handled by other listeners (e.g. a draggable container or
		// chartjs-plugin-zoom, which would otherwise start a drag-to-zoom gesture of its own)
		event.stopImmediatePropagation();

		mouseGestureActive = true;
		mouseMoved = false;
		mouseDownX = event.clientX;
		mouseDownY = event.clientY;

		view.addEventListener("mousemove", onMouseMove, { capture: true });
		view.addEventListener("mouseup", onMouseUp, { capture: true });
		disableSelection();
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

		if (touchEndingTimeout !== undefined) {
			clearTimeout(touchEndingTimeout);
			touchEndingTimeout = undefined;
		}

		util.dragStartCallback(event, chartInstance, state);

		// the touch is tracked regardless (so that the emulated mouse events following it are ignored), but if no data
		// point was grabbed, the gesture is not ours: let other listeners (e.g. chartjs-plugin-zoom) handle it
		if (state.element) event.stopImmediatePropagation();
	}

	function onTouchMove(event: TouchEvent) {
		const touch = findActiveTouch(event);
		if (activeTouchIdentifier === null || !state.element || !touch) return;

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

		endTouchGesture();

		if (!state.element) return;

		event.stopImmediatePropagation();
		util.dragEndCallback(event, chartInstance, state);
	}

	// capture: run before the other listeners on the canvas (e.g. chartjs-plugin-zoom's, which may have been bound
	// before ours), so that they never see a gesture that grabs a data point
	const capture = true;
	canvas.addEventListener("pointerdown", onPointerDown, { capture });
	canvas.addEventListener("mousedown", onMouseDown, { capture });
	canvas.addEventListener("touchstart", onTouchStart, {
		capture,
		passive: true,
	});
	canvas.addEventListener("touchmove", onTouchMove, {
		capture,
		passive: false,
	});
	canvas.addEventListener("touchend", onTouchEnd, { capture });
	canvas.addEventListener("touchcancel", onTouchEnd, { capture });

	return function unbindDragListeners() {
		canvas.removeEventListener("pointerdown", onPointerDown, { capture });
		canvas.removeEventListener("mousedown", onMouseDown, { capture });
		canvas.removeEventListener("touchstart", onTouchStart, { capture });
		canvas.removeEventListener("touchmove", onTouchMove, { capture });
		canvas.removeEventListener("touchend", onTouchEnd, { capture });
		canvas.removeEventListener("touchcancel", onTouchEnd, { capture });

		// abort a drag in progress (e.g. when dragging gets disabled from within onDrag): restore the tooltip
		// animation & reset the state, as beforeEvent would otherwise keep swallowing all events of the chart
		if (
			mouseGestureActive ||
			(activeTouchIdentifier !== null && state.element)
		) {
			const tooltipOptions = chartInstance.config.options?.plugins?.tooltip;
			if (tooltipOptions) tooltipOptions.animation = state.eventSettings;
		}
		state.element = null;
		state.boundaryDrag = undefined;
		state.curIndex = undefined;
		state.isDragging = false;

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

/**
 * Binds the drag listeners if the chart opted in, i.e. if its resolved `options.plugins.dragData` (which honours
 * `Chart.defaults`) is `true` or an options object, and unbinds them otherwise. The plugin's hooks run for every chart
 * it is registered for, but charts that did not opt in are left untouched.
 */
function syncDragListeners(chartInstance: Chart) {
	// only `dragData` itself is read, so that none of its callbacks get resolved as scriptable options
	const pluginOptions = chartInstance.options?.plugins?.dragData;
	const enabled =
		pluginOptions === true ||
		(typeof pluginOptions === "object" && pluginOptions !== null);

	if (!enabled) {
		unbindDragListeners(chartInstance);
	} else if (!unbindListenersStore.has(chartInstance)) {
		unbindListenersStore.set(
			chartInstance,
			bindDragListeners(chartInstance, ensureState(chartInstance)),
		);
	}
}

function unbindDragListeners(chartInstance: Chart) {
	unbindListenersStore.get(chartInstance)?.();
	unbindListenersStore.delete(chartInstance);
}

function ensureState(chartInstance: Chart): DragDataState {
	let state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id);

	if (!state) {
		state = {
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
			parsing: false,
		};

		ChartJSDragDataPlugin.statesStore.set(chartInstance.id, state);
	}

	return state;
}

const ChartJSDragDataPlugin = {
	id: "dragdata",
	statesStore: new Map<Chart["id"], DragDataState>(),
	afterInit(chartInstance) {
		syncDragListeners(chartInstance);
	},
	// dragging is enabled & disabled at runtime by changing the options & calling chart.update()
	afterUpdate(chartInstance) {
		syncDragListeners(chartInstance);
	},
	beforeEvent(chartInstance) {
		const state = ChartJSDragDataPlugin.statesStore.get(chartInstance.id);

		// only while a data point is being dragged; other events are passed through to other plugins
		if (state?.isDragging) {
			const pluginOptions = chartInstance.config.options?.plugins?.dragData;

			if (
				typeof pluginOptions === "object" &&
				pluginOptions.showTooltip === false
			) {
				chartInstance.tooltip?.setActiveElements([], { x: 0, y: 0 });
			} else {
				(chartInstance.tooltip as any | undefined)?.update();
			}

			return false;
		}
	},
	beforeDestroy(chartInstance) {
		// note: the canvas is still available in beforeDestroy, but not in afterDestroy
		unbindDragListeners(chartInstance);
	},
	afterDestroy(chartInstance) {
		ChartJSDragDataPlugin.statesStore.delete(chartInstance.id);
	},
	// `any`, so that the plugin is also accepted in the `plugins` of a chart of a single type, e.g. `Chart<"line">`
} as const satisfies ChartPlugin<any> & Record<string, any>;

export default ChartJSDragDataPlugin;
