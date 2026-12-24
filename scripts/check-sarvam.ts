/** Prints one real round trip through each Sarvam model: npm run check:sarvam */
import { checkEverything } from "@/lib/check";

const steps = await checkEverything();
for (const s of steps) console.log(`${s.ok ? "ok  " : "FAIL"} ${s.step} (${s.seconds} s)\n     ${s.result}`);
process.exit(steps.every((s) => s.ok) ? 0 : 1);
