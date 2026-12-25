import type { Page } from "@playwright/test";

import path from "path";
import { test } from "playwright-test-coverage";
import { pathToFileURL } from "url";

import type { MagnetVariant } from "../../__utils__/magnet";
import { MagnetImplementations } from "../../__utils__/magnet";

/** The page built from tests/e2e/harness by `pnpm run build` */
const harnessUrl = pathToFileURL(
	path.resolve(__dirname, "../../../dist/test/e2e-harness.html"),
).href;

/** Precision for rounding the values on the grid */
const ROUNDING_PRECISION = 4;

export type SetupTestOptions = Pick<
	TestChartSetupOptions,
	"demo" | "draggableAxis" | "disablePlugin"
> & { magnet?: MagnetVariant };

export async function setupE2ETest(
	{ magnet = "none", ...options }: SetupTestOptions,
	page: Page,
	isMobile: boolean,
) {
	await test.step(`Load & initialize chart '${options.demo}'`, async () => {
		if (isMobile) {
			let viewport = page.viewportSize();

			// switch to landscape so that the chart takes full screen size
			if (viewport?.width && viewport.width < viewport.height) {
				await page.setViewportSize({
					width: viewport!.height,
					height: viewport!.width,
				});
			}
		}

		await page.goto(harnessUrl);

		// create the chart of the demo in browser context
		await page.evaluate((options) => window.setupChart(options), {
			...options,
			roundingPrecision: ROUNDING_PRECISION,
			// functions cannot be passed to the page
			magnetImplSerialized: MagnetImplementations[magnet]?.toString(),
		});
	});
}
