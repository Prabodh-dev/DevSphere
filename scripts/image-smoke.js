// Usage: node scripts/image-smoke.js [x64|arm64]
// Checks a built Docker image from the inside: loads the native bcrypt module,
// hashes a string with a low cost and compares it. The release workflow runs it
// once per architecture before anything is published:
//
//   docker run --rm --entrypoint node <image> scripts/image-smoke.js arm64
//
// With an architecture argument it also checks that the container really runs
// that architecture (Node's name for it: x64 or arm64).
import bcrypt from "bcrypt";
import { cliLogger as log } from "../utils/logger.js";

const expected = process.argv[2];
if (expected && process.arch !== expected) {
  log.error(`Expected ${expected} but running on ${process.arch}`);
  process.exit(1);
}

const hash = await bcrypt.hash("smoke-test", 4);
const right = await bcrypt.compare("smoke-test", hash);
const wrong = await bcrypt.compare("another-string", hash);
if (!right || wrong || !hash.startsWith("$2")) {
  log.error("bcrypt did not hash and compare correctly");
  process.exit(1);
}

log.info(
  `bcrypt works on ${process.platform}/${process.arch} (node ${process.version})`
);
