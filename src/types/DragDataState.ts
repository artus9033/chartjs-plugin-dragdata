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
	 * points, where set (the defaults are `xAxisKey: "x"`, `yAxisKey: "y"` and, for radial charts, `key: "r"`)
	 */
	parsing: { xAxisKey?: string; yAxisKey?: string; key?: string } | false;
};
