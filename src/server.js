async function localProjectMemoryTurn(input) {
  try {
    const q = input.message.text;
    if (!q.trim() || q.trimStart().startsWith("/") || input.restartContinuationOfRunId) return "";
    const result = await localProjectMemoryCall(
      {
        op: "context",
        handoff: !!input.handoff,
        q: q.slice(0, 1400),
        tid: input.threadId,
        run: input.runId,
        agent: input.modelSelection.instanceId || input.providerThread.providerInstanceId,
        native: input.providerThread.nativeThreadRef?.nativeId || "",
        fresh: input.nativeThreadHasTurns === false,
      },
      260,
    );
    if (!result?.text || typeof result.text !== "string" || result.text.length > 5000) return "";
    return result.text.trimEnd();
  } catch {
    return "";
  }
}

function localMemoryEffect(input) {
  return $f(() => localProjectMemoryTurn(input));
}
