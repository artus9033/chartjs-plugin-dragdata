// only its types: the plugin itself is bundled into the page of the tests with its demo
/// <reference types="chartjs-plugin-zoom" />
import type { Page } from "playwright";
import { expect, test } from "playwright-test-coverage";

import { setupE2ETest } from "./__fixtures__";
import { playwrightTestDrag } from "./__fixtures__/interaction";
import { playwrightCalcCanvasBB } from "./__utils__/chartUtils";

/**
 * Tests that the plugin coexists with other interaction plugins (chartjs-plugin-zoom with drag-to-zoom or panning),
 * i.e. that it only captures gestures that actually grab a data point and passes all other events through.
 * See issue #165.
 */

const demo = "line-zoom";

test.describe.configure({ mode: "parallel" });

async function getXScaleRange(page: Page): Promise<[number, number]> {
	return await page.evaluate(() => [
		window.testedChart.scales["x"].min,
		window.testedChart.scales["x"].max,
	]);
}

async function getFirstDataPoint(page: Page) {
	return await page.evaluate(() =>
		JSON.stringify(window.testedChart.data.datasets[0].data[0]),
	);
}

/** returns the page coordinates of a point inside the chart area, given as fractions of its width & height */
async function getChartAreaPosition(
	page: Page,
	fractionX: number,
	fractionY: number,
) {
	const canvasBB = await playwrightCalcCanvasBB(page);
	const chartArea = await page.evaluate(() => window.testedChart.chartArea);

	return {
		x: canvasBB.x + chartArea.left + chartArea.width * fractionX,
		y: canvasBB.y + chartArea.top + chartArea.height * fractionY,
	};
}

/** performs a drag gesture over an empty area of the chart (the bottom-right quarter of the chart area) */
async function dragOverEmptyArea(page: Page) {
	const start = await getChartAreaPosition(page, 0.55, 0.85),
		end = await getChartAreaPosition(page, 0.95, 0.99);

	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	await page.mouse.move(end.x, end.y, { steps: 5 });
	await page.mouse.up();
}

for (const disablePlugin of [false, true]) {
	test.describe(`drag-to-zoom with data dragging ${disablePlugin ? "disabled" : "enabled"}`, () => {
		test.beforeEach("Setup page for test", async ({ page, isMobile }) => {
			test.skip(isMobile, "Drag-to-zoom is a mouse-only interaction");

			await setupE2ETest(
				{ demo, draggableAxis: "both", disablePlugin },
				page,
				isMobile,
			);
		});

		test("a drag over an empty area zooms the chart and does not modify the data", async ({
			page,
		}) => {
			const [minBefore, maxBefore] = await getXScaleRange(page);
			const dataBefore = await getFirstDataPoint(page);

			await dragOverEmptyArea(page);

			const [minAfter, maxAfter] = await getXScaleRange(page);

			expect(maxAfter - minAfter).toBeLessThan(maxBefore - minBefore);
			expect(await getFirstDataPoint(page)).toEqual(dataBefore);

			// the demo resets the zoom on a double click (Chart.js handles events in the next animation frame)
			const { x, y } = await getChartAreaPosition(page, 0.5, 0.9);
			await page.mouse.dblclick(x, y);

			await expect
				.poll(() => getXScaleRange(page))
				.toEqual([minBefore, maxBefore]);
		});
	});
}

test.describe("data dragging with drag-to-zoom enabled", () => {
	test.beforeEach("Setup page for test", async ({ page, isMobile }) => {
		test.skip(isMobile, "Drag-to-zoom is a mouse-only interaction");

		await setupE2ETest({ demo, draggableAxis: "both" }, page, isMobile);
	});

	test("a drag of a data point moves the point and does not zoom the chart", async ({
		page,
	}) => {
		const [minBefore, maxBefore] = await getXScaleRange(page);

		await playwrightTestDrag({
			page,
			dragPointSpec: { datasetIndex: 0, index: 0 },
			dragDestPointSpecOrStartPointOffset: { datasetIndex: 1, index: 3 },
			whichAxis: "both",
			draggableAxis: "both",
			isCategoricalX: false,
			isCategoricalY: false,
		});

		expect(await getXScaleRange(page)).toEqual([minBefore, maxBefore]);

		// the point drag must not have started a drag-to-zoom gesture in the background: moving the mouse afterwards
		// must not draw a zoom rectangle, nor may the next click zoom the chart
		const emptyAreaStart = await getChartAreaPosition(page, 0.55, 0.85),
			emptyAreaEnd = await getChartAreaPosition(page, 0.95, 0.99);
		await page.mouse.move(emptyAreaStart.x, emptyAreaStart.y, { steps: 5 });
		expect(
			await page.evaluate(() => window.testedChart.isZoomingOrPanning()),
		).toBe(false);
		await page.mouse.move(emptyAreaEnd.x, emptyAreaEnd.y, { steps: 5 });
		await page.mouse.down();
		await page.mouse.up();

		expect(await getXScaleRange(page)).toEqual([minBefore, maxBefore]);
	});
});

test.describe("data dragging with panning enabled", () => {
	test.beforeEach("Setup page for test", async ({ page, isMobile }) => {
		test.skip(isMobile, "The gestures of this test are made with a mouse");

		await setupE2ETest({ demo, draggableAxis: "both" }, page, isMobile);

		// chartjs-plugin-zoom pans with Hammer.js, which listens to pointer events
		await page.evaluate(() => {
			window.testedChart.options.plugins!.zoom = {
				pan: { enabled: true, mode: "xy" },
			};
			window.testedChart.update();
		});
	});

	test("a drag of a data point moves the point and does not pan the chart", async ({
		page,
	}) => {
		const rangeBefore = await getXScaleRange(page);

		await playwrightTestDrag({
			page,
			dragPointSpec: { datasetIndex: 0, index: 0 },
			dragDestPointSpecOrStartPointOffset: { datasetIndex: 1, index: 3 },
			whichAxis: "both",
			draggableAxis: "both",
			isCategoricalX: false,
			isCategoricalY: false,
		});

		expect(await getXScaleRange(page)).toEqual(rangeBefore);
	});

	test("a drag over an empty area pans the chart and does not modify the data", async ({
		page,
	}) => {
		const [minBefore, maxBefore] = await getXScaleRange(page);
		const dataBefore = await getFirstDataPoint(page);

		await dragOverEmptyArea(page);

		const [minAfter, maxAfter] = await getXScaleRange(page);

		expect(minAfter).toBeLessThan(minBefore);
		expect(maxAfter - minAfter).toBeCloseTo(maxBefore - minBefore);
		expect(await getFirstDataPoint(page)).toEqual(dataBefore);
	});
});
