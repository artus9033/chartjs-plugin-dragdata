// Writes reports of the Istanbul coverage data collected by the E2E tests: e2eCoverageReport.mts <raw data directory> <output directory>
import fs from "node:fs";
import path from "node:path";

import libCoverage from "istanbul-lib-coverage";
import libReport from "istanbul-lib-report";
import libSourceMaps from "istanbul-lib-source-maps";
import reports from "istanbul-reports";

async function report(rawDir: string, dir: string) {
	const merged = libCoverage.createCoverageMap();

	for (const file of fs.readdirSync(rawDir)) {
		merged.merge(JSON.parse(fs.readFileSync(path.join(rawDir, file), "utf8")));
	}

	// the TypeScript rollup plugin emits a source path relative to its outDir, see https://github.com/rollup/plugins/issues/1779
	for (const file of merged.files()) {
		// the typings of istanbul-lib-coverage lack the source map
		const { inputSourceMap } = merged.fileCoverageFor(file).data as {
			inputSourceMap?: { sources: string[] };
		};

		if (inputSourceMap) inputSourceMap.sources = [file];
	}

	// the coverage is collected from a bundle, so it is mapped back to the sources
	const coverageMap = await libSourceMaps
		.createSourceMapStore()
		.transformCoverage(merged);
	const context = libReport.createContext({ dir, coverageMap });

	for (const reporter of ["lcov", "text-summary"] as const) {
		reports.create(reporter).execute(context);
	}
}

void report(process.argv[2], process.argv[3]);
