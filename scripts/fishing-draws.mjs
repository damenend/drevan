import crypto from "node:crypto";
import { syncBuiltinESMExports } from "node:module";
// Only override synchronous cast draws inside the isolated journey process.
export async function withCastRandom(random, run) {
  const original = crypto.randomBytes;
  crypto.randomBytes = (size, ...args) => {
    if (size !== 8 || args.length) return original(size, ...args);
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(Math.floor(random() * 2 ** 53)) << 11n);
    return buffer;
  };
  try {
    syncBuiltinESMExports();
    return await run();
  } finally {
    crypto.randomBytes = original;
    syncBuiltinESMExports();
  }
}
