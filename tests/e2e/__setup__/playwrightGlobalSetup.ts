import fs from "fs";

import commonGlobalSetup from "../../__setup__/commonGlobalSetup";
import { rawCoverageDir } from "./coverageDir";

// run just once, not for each playwright worker
// eslint-disable-next-line require-await
export default async function () {
	// remove the raw coverage data of previous runs
	fs.rmSync(rawCoverageDir, { recursive: true, force: true });

	commonGlobalSetup(["e2e"]);
}
