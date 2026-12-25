import fs from "fs";
import path from "path";

import commonGlobalSetup from "../../__setup__/commonGlobalSetup";
import { rawCoverageDir } from "./coverageDir";

// run just once, not for each playwright worker
// eslint-disable-next-line require-await
export default async function () {
	// remove the raw coverage data of previous runs
	fs.rmSync(rawCoverageDir, { recursive: true, force: true });

	if (
		!fs.existsSync(
			path.resolve(__dirname, "../../../dist/test/e2e-harness.html"),
		)
	) {
		throw new Error(
			"The page that the E2E tests run in is not built: run `pnpm run build` first",
		);
	}

	commonGlobalSetup(["e2e"]);
}
