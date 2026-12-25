import type { ChartConfiguration } from "chart.js";
import { describe, expect, it } from "vitest";

// these tests are verified by the type checker (`pnpm typecheck`), the assertions are only a formality
describe("type augmentations of Chart.js", () => {
	it("accept a boolean or a per-axis object as the dragData of datasets & data points", () => {
		const config: ChartConfiguration<"scatter"> = {
			type: "scatter",
			data: {
				datasets: [
					{
						dragData: true,
						data: [
							{ x: 1, y: 1, dragData: true },
							{ x: 2, y: 2, dragData: false },
						],
					},
					{ dragData: false, data: [] },
					{
						dragData: { dragX: true },
						data: [{ x: 1, y: 1, dragData: { dragX: false, dragY: true } }],
					},
				],
			},
		};

		expect(config.data.datasets).toHaveLength(3);
	});

	it("reject invalid per-axis objects", () => {
		const config: ChartConfiguration<"scatter"> = {
			type: "scatter",
			data: {
				datasets: [
					{
						dragData: {
							// @ts-expect-error unknown option
							dragZ: true,
						},
						data: [],
					},
					{
						data: [
							{
								x: 1,
								y: 1,
								dragData: {
									// @ts-expect-error not a boolean
									dragY: "yes",
								},
							},
						],
					},
				],
			},
		};

		expect(config.data.datasets).toHaveLength(2);
	});
});
