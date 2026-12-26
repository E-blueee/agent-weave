// Shared by the desktop and Android project views. The paired host already
// streams activeOrderKey with each thread shell. Unlike the flat inbox, a
// folder keeps a manual position even when a new message arrives.
const awFolderOrder = (() => {
  const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  function sort(threads) {
    return [...threads].sort((a, b) => {
      // Keep the native "latest message" order for new, unarranged chats.
      if (!a.activeOrderKey || !b.activeOrderKey) return !!a.activeOrderKey - !!b.activeOrderKey;
      return compare(a.activeOrderKey, b.activeOrderKey) ||
        compare(a.environmentId, b.environmentId) || compare(a.id, b.id);
    });
  }

  // Accept the final order (including folded rows). On first arrangement
  // freeze the whole group, then normally only the moved row needs a write.
  // Use the host's own fractional-key function in both builds.
  function plan(threads, moved, between, keepSlots = false) {
    if (threads.length < 2) return [];
    const keys = threads.map(t => t === moved ? null : t.activeOrderKey || null);
    function fill(start, end) {
      if (start >= end) return true;
      const mid = Math.floor((start + end) / 2);
      const key = between(keys[start - 1] ?? null, keys[end] ?? null);
      if (!key) return false;
      keys[mid] = key;
      return fill(start, mid) && fill(mid + 1, end);
    }
    function allocate() {
      if (keepSlots && moved?.activeOrderKey && threads.every(t => t.activeOrderKey)) {
        // A machine filter can hide interleaved rows. Reuse only visible
        // slots, leaving the other machines in their original positions.
        const slots = threads.map(t => t.activeOrderKey);
        if (new Set(slots).size === slots.length) return slots.sort(compare);
      }
      for (let i = 0; i < keys.length; i++) {
        if (keys[i]) continue;
        const start = i;
        while (i < keys.length && !keys[i]) i++;
        // Equal neighbors can occur when two peers move rows concurrently.
        if (!fill(start, i)) {
          keys.fill(null);
          if (!fill(0, keys.length)) throw new Error("Could not allocate order keys");
          break;
        }
      }
      return keys;
    }
    const next = allocate();
    // Assign from the bottom, keeping still-unassigned rows at the top.
    const writes = [];
    for (let i = threads.length - 1; i >= 0; i--) {
      if (threads[i].activeOrderKey !== next[i]) writes.push({ thread: threads[i], orderKey: next[i] });
    }
    return writes;
  }
  return { sort, plan };
})();
