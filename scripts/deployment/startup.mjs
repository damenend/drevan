import { protect } from "./gate.mjs";
import { basename } from "node:path";
await protect("/var/lib/drevan-deploy/access", basename(process.cwd()));
