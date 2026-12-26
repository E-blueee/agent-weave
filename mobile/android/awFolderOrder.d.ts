import type { EnvironmentThreadShell as Thread } from "@t3tools/client-runtime/state/shell";
import type { pinOrderKeyBetween } from "@t3tools/shared/pinOrderKey";

export declare const awFolderOrder: {
  sort(rows: readonly Thread[]): Thread[];
  plan(
    rows: readonly Thread[],
    moved: Thread,
    between: typeof pinOrderKeyBetween,
    keepSlots?: boolean,
  ): { thread: Thread; orderKey: string }[];
};
