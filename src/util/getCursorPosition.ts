import type { Chart, ChartType } from "chart.js";
import { getRelativePosition } from "chart.js/helpers";

import type { DragDataEvent, DragDataState } from "../types";

/**
 * The position of the cursor relative to the canvas. During a touch gesture it is that of the finger which drags,
 * whereas Chart.js reads the first finger on the screen from a touch event.
 */
export function getCursorPosition<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	state: DragDataState | undefined,
) {
	return getRelativePosition(
		(state?.touch ?? event) as MouseEvent,
		chartInstance as any,
	);
}
