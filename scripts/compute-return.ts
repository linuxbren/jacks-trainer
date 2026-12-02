import { writeFileSync } from "node:fs";
import { computeReturns } from "../src/engine/index";

const started = Date.now();
const report = computeReturns({
  verifyHits: 25,
  onProgress: (done, total) => {
    const sec = ((Date.now() - started) / 1000).toFixed(0);
    console.log(`${done}/${total} ${sec}s`);
  },
});
const out = {
  ...report,
  elapsedSec: (Date.now() - started) / 1000,
};
writeFileSync("/tmp/return.json", JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
