# Changes

## 0.2.0-beta.9

- Check for desktop updates in Settings → About, read the release notes, stage the next launch or roll back to the previous build. Updates are fast-forward only from the `main` branch of this repository.
- Navigate rendered Markdown by heading, search the full outline, scroll long documents across screens and open chat links in reading mode. LaTeX formulas render by default; the appearance switch still controls later changes.
- Select PDF, Word and PowerPoint regions in the project preview and send comments with page coordinates, available text and optional cropped images. Scroll with the wheel, near an edge or by dragging the scrollbar while a selection stays anchored. Press Escape once to leave selection mode.
- Leave explicit project memory requests to the local memory service, and remind agents to keep project files unchanged unless a file edit was requested. Finished turns produce compact handoff notes, and the experiment monitor keeps a searchable history of collected curves.
- After a T3 server restart, goal mode treats the automatic restart continuation as the same round and continues with the next round when it finishes.
- The experiment monitor merges the DDP ranks of one run into one card and reports missing ranks, rank log errors and out-of-memory failures.
- Add the Android source, the paired desktop update protocol and the mobile experiment view. This channel publishes source only: `sync-mobile` reports an unsupported release until a mobile release is configured in `versions.json`.

## 0.1.3 maintenance

- Organize translations, feature mappings and protocol documentation. Keep the existing desktop feature set.
- Exercise builds and rollback on Windows and Linux, then compare shared output in CI.
