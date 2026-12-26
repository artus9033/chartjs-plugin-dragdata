import type {
	AnimationSpec,
	CartesianScaleOptions,
	ChartType,
	InteractionItem,
} from "chart.js";

/** @internal */
export type DragDataState = {
	element: InteractionItem | null;
	yAxisID: string;
	xAxisID: string;
	rAxisID: string;
	/** the type of the dragged dataset, which in a mixed chart is not that of the chart */
	type: ChartType | undefined;
	/** the axis of the values of the dragged dataset: `x` for horizontal bars (`indexAxis: "y"`) */
	valueAxis?: string;
	stacked: CartesianScaleOptions["stacked"];
	floatingBar: boolean;
	/** for floating bars: the index of the dragged end in "resize" mode, decided at drag start */
	floatingBarEnd?: 0 | 1;
	/** for floating bars: the (parsed) `[start, end]` values of the bar when the drag started */
	floatingBarInitInterval?: [number, number];
	/** for floating bars: the value on the value axis under the cursor when the drag started */
	floatingBarGrabValue?: number;
	initValue: number;
	curDatasetIndex: number | undefined;
	curIndex: number | undefined;
	eventSettings: AnimationSpec<ChartType> | false | undefined;
	isDragging: boolean;
	/** The finger that drags, while a touch gesture is tracked */
	touch?: Touch;
	/**
	 * the chart.js `parsing` option as resolved by chart.js for the dragged dataset: the keys of its object data
	 * points, where set (the defaults are `xAxisKey: "x"`, `yAxisKey: "y"` and `key: "r"` for radial charts,
	 * `key: "value"` for pie / doughnut charts)
	 */
	parsing: { xAxisKey?: string; yAxisKey?: string; key?: string } | false;
	/** the state of dragging a pie / doughnut arc (angles in radians, see `calcArc`) */
	arc?: {
		/** the angle of the dragged boundary of the arc, relative to the chart's rotation */
		edgeAngle: number;
		/** whether the dragged boundary is the arc's end (or its start, for the last visible arc) */
		atEnd: boolean;
		/** the last angle of the cursor around the center of the arc */
		cursorAngle: number;
	};
	/** the state of dragging the boundary between two polar area chart segments (angles in degrees); undefined otherwise */
	boundaryDrag?: {
		datasetIndex: number;
		/** the index of the segment on the counter-clockwise side of the boundary */
		leftIndex: number;
		/** the index of the segment on the clockwise side of the boundary */
		rightIndex: number;
		/** the angles of all segments (also hidden ones), as applied to the chart */
		angles: number[];
		/** the angle of the left segment when the boundary was grabbed */
		leftAngle: number;
		/** the sum of the angles of the visible segments when the boundary was grabbed */
		totalAngle: number;
		/** the angle of the right segment when the boundary was grabbed */
		rightAngle: number;
		/** the last angle of the cursor around the center, in radians */
		cursorAngle: number;
		/** the angle the cursor moved around the center since the boundary was grabbed */
		angleDelta: number;
	};
};
