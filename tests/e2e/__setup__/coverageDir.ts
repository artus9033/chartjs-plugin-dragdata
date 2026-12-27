/** Where the raw coverage data of the E2E tests is written; package.json passes the same path to the coverage report. */
export const rawCoverageDir = "coverage/e2e/raw";

// playwright-test-coverage reads the variable when it is first imported
process.env.ISTANBUL_TEMP_DIR = rawCoverageDir;
