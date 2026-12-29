import { ensureSeed } from "./seed";
import type { BoardScope } from "./types";

const seeded = globalThis as unknown as { seedReady?: Partial<Record<BoardScope, Promise<void>>> };

export async function readyScope(scope: BoardScope): Promise<void> {
  seeded.seedReady ??= {};
  seeded.seedReady[scope] ??= ensureSeed(scope).catch((error: unknown) => {
    seeded.seedReady![scope] = undefined;
    throw error;
  });
  await seeded.seedReady[scope];
}
