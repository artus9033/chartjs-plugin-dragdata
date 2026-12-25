import chokidar from "chokidar";
import path from "path";

import { requireUncached } from "./utils";

const demosSrcDirPath = path.dirname(__filename),
	testsDataDefFilePath = path.join(
		path.dirname(__filename),
		"..",
		"..",
		"tests",
		"__data__",
		"data.ts",
	);

let bundlerRunning: boolean = false;

function logBundlerResult(success: boolean) {
	if (success) {
		console.log("Bundling finished successfully");
	} else {
		console.error("Bundling failed");
	}

	console.log();
}

// eslint-disable-next-line @typescript-eslint/no-floating-promises -- this is the entrypoint
(async function main() {
	const { assetSpecs, bundle } = requireUncached(
		"./bundle",
	) as typeof import("./bundle");

	console.info(`Watching for changes in ${demosSrcDirPath}`);
	console.log();

	console.info("Bundling initially at start");

	logBundlerResult(await bundle());

	chokidar
		.watch(
			[
				demosSrcDirPath,
				testsDataDefFilePath,
				...assetSpecs.map(({ sourcePath }) => sourcePath),
			],
			{ ignoreInitial: true },
		)
		.on("all", async (event, path) => {
			console.log("Event:", event, path);

			if (bundlerRunning) {
				console.log("Bundler is already running, skipping this event");
				return;
			}

			console.log("Starting bundler");

			bundlerRunning = true;

			const success = await bundle();
			logBundlerResult(success);

			bundlerRunning = false;
		});
})();
