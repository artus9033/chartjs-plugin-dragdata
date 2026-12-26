import type { Chart, ChartType, Point } from "chart.js";

import ChartJSDragDataPlugin from "../../plugin";
import type {
	ChartDataItemType,
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../../types";
import type { AxisDraggingConfiguration } from "../../types/DraggingConfiguration";
import { cloneDataPoint } from "../cloneDataPoint";
import { getCursorPosition } from "../getCursorPosition";
import { resolveRound } from "../resolveRound";
import { roundValue } from "../roundValue";
import { clipValue } from "./clipValue";

/** @internal */
export function calcCartesian<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	data: NonNullable<ChartDataItemType<TType>>,
	{ xAxisDraggingDisabled, yAxisDraggingDisabled }: AxisDraggingConfiguration,
	state: DragDataState | undefined = ChartJSDragDataPlugin.statesStore.get(
		chartInstance.id,
	),
): NonNullable<ChartDataItemType<ChartType>> {
	if (!state) return data;

	const dataPoint = cloneDataPoint(data)!;

	let { x: cursorX, y: cursorY } = getCursorPosition(
		event,
		chartInstance,
		state,
	);

	const xScale = chartInstance.scales[state.xAxisID],
		yScale = chartInstance.scales[state.yAxisID];
	const cursorValueX = xScale.getValueForPixel(cursorX)!,
		cursorValueY = yScale.getValueForPixel(cursorY)!;

	const pluginOptions = chartInstance.config.options?.plugins
		?.dragData as OptionalPluginConfiguration<TType>;
	const rounding = pluginOptions?.round;

	const x = clipValue(
		roundValue(cursorValueX, resolveRound(rounding, "x")),
		xScale.min,
		xScale.max,
	);
	const y = clipValue(
		roundValue(cursorValueY, resolveRound(rounding, "y")),
		yScale.min,
		yScale.max,
	);

	const isHorizontal = state.valueAxis === "x";

	if (state.floatingBar) {
		// a floating bar is only dragged along its value axis: x for horizontal bars, y for vertical ones
		const bar = dataPoint as [number, number];

		if (pluginOptions?.floatingBarMode === "move") {
			// move the whole bar by the distance of the cursor from where it grabbed the bar; the distance
			// (not each end) is rounded & clamped, so that the bar keeps its size & stays within the scale's bounds
			const valueScale = isHorizontal ? xScale : yScale;
			const [start, end] = state.floatingBarInitInterval!;
			const delta = clipValue(
				roundValue(
					(isHorizontal ? cursorValueX : cursorValueY) -
						state.floatingBarGrabValue!,
					resolveRound(rounding, isHorizontal ? "x" : "y"),
				),
				// an end that is outside the bounds already is not moved to them, it only cannot move further out
				Math.min(0, valueScale.min - Math.min(start, end)),
				Math.max(0, valueScale.max - Math.max(start, end)),
			);
			// to 15 significant digits, which removes the noise of the floating-point addition (1.1 + 0.1)
			bar[0] = Number((start + delta).toPrecision(15));
			bar[1] = Number((end + delta).toPrecision(15));
		} else {
			// the end that was closer to the cursor at drag start (see dragStartCallback) follows the cursor
			bar[state.floatingBarEnd!] = isHorizontal ? x : y;
		}

		return dataPoint;
	}

	if ((dataPoint as Point).x !== undefined && !xAxisDraggingDisabled) {
		(dataPoint as Point).x = x;
	}

	if ((dataPoint as Point).y !== undefined) {
		if (!yAxisDraggingDisabled) {
			(dataPoint as Point).y = y;
		}
		return dataPoint;
	} else {
		if (isHorizontal) {
			if (!xAxisDraggingDisabled) {
				return x;
			} else {
				return dataPoint;
			}
		} else {
			if (!yAxisDraggingDisabled) {
				return y;
			} else {
				return dataPoint;
			}
		}
	}
}
