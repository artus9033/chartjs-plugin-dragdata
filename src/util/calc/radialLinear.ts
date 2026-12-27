import type { ArcElement, Chart, ChartType, RadialLinearScale } from "chart.js";

import ChartJSDragDataPlugin from "../../plugin";
import type {
	DragDataEvent,
	DragDataState,
	OptionalPluginConfiguration,
} from "../../types";
import { getCursorPosition } from "../getCursorPosition";
import { resolveRound } from "../resolveRound";
import { roundValue } from "../roundValue";
import { clipValue } from "./clipValue";

/** @internal */
export function calcRadialLinear<TType extends ChartType>(
	event: DragDataEvent,
	chartInstance: Chart<TType>,
	curIndex: number,
	rAxisID: string,
	state: DragDataState | undefined = ChartJSDragDataPlugin.statesStore.get(
		chartInstance.id,
	),
) {
	let { x: cursorX, y: cursorY } = getCursorPosition(
		event,
		chartInstance,
		state,
	);
	const rScale = chartInstance.scales[rAxisID] as RadialLinearScale;
	// the point of a radar chart is dragged along its axis, which is aligned with a line of the scale
	let { angle: axisAngleRad } = rScale.getPointPositionForValue(
		curIndex,
		chartInstance.scales[rAxisID].max,
	);
	// the cosine of the greatest angle between the cursor & the axis at which the cursor still drags the value: 90°
	let minCos = 0;

	if (state?.type === "polarArea" && state.element) {
		// the segment of a polar area chart is dragged along its centre line, as chart.js laid it out (segments
		// need not be equally wide), from anywhere within 90° of that line or inside the segment, if it is wider
		const { startAngle, endAngle } = (
			chartInstance.getDatasetMeta(state.element.datasetIndex).data[
				curIndex
			] as unknown as ArcElement
		).getProps(["startAngle", "endAngle"], true);

		axisAngleRad = (startAngle + endAngle) / 2;
		minCos = Math.min(0, Math.cos((endAngle - startAngle) / 2));
	}
	const { xCenter, yCenter } = rScale;

	// we calculate the dot product of the vector from center to cursor & the axis direction vector
	// center-to-cursor vector v
	let vx = cursorX - xCenter;
	let vy = cursorY - yCenter;
	// axis direction vector d
	let dx = Math.cos(axisAngleRad);
	let dy = Math.sin(axisAngleRad);
	// dot product of v & d
	let dotProduct = vx * dx + vy * dy;
	// Euclidean distance between cursor & center
	const distance = Math.hypot(vx, vy);
	let d =
		// if dot product <= 0, then the point is on the opposite side of the center than the direction of the axis
		dotProduct > distance * minCos ? distance : 0;

	// calculate the value from distance
	let v = rScale.getValueForDistanceFromCenter(d);

	// apply rounding
	v = roundValue(
		v,
		resolveRound(
			(
				chartInstance.config.options?.plugins
					?.dragData as OptionalPluginConfiguration<TType>
			)?.round,
			"r",
		),
	);

	v = clipValue(
		v,
		chartInstance.scales[rAxisID].min,
		chartInstance.scales[rAxisID].max,
	);

	return v;
}
