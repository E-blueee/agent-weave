# Maintaining both desktop builds

[中文版](maintenance.zh-CN.md) · [Linux and Windows development guide (中文)](development.zh-CN.md) · [Versions](../versions.json) · [Feature map](../common/features/catalog.json) · [Changes](../CHANGELOG.md)

Develop on `dev`. Put reusable logic in `common/shared`, interface changes in `common/ui`, translations in `common/i18n`, and client contracts in `common/protocol`. Keep host integration in `linux` and `windows`. The [Android source and signing guide](../mobile/android/README.md) live in this repository. Credentials, local integrations and signing keys stay on the user's machine.

## Version decisions and releases

[versions.json](../versions.json) owns the versions. The compatibility file `VERSION` mirrors the shared Windows and Linux version. Use commit IDs for routine changes. Increment `-dev.N` for a new test build. Increment the patch for compatible fixes, the minor for compatible features, and the major for breaking changes. Maintainers choose the version, scope and release date.

```sh
python -B tools/version.py check --base origin/main
python -B tools/version.py suggest
python -B tools/version.py suggest --target android
python -B tools/version.py set 0.3.1 --target all
```

The last command previews the next patch version. Moving Android from `2.5.0-p14` requires build 15 or higher. The tag keeps the `-p15` suffix for older clients. Choose `--target desktop` or `--target android` for independent fixes. Only add `--approve` to write local files. The `sync` command also previews by default and only repairs the desktop mirror. Review the diff and update both READMEs and the change log.

1. Use Node.js 24. Install jsdom@30.1.0 and typescript@6.0.3 outside the checkout and point `JSDOM` and `TS` at the package directories. Run `python -B tests/desktop.py --download` or replace `--download` with `--source PATH` for an unmodified upstream extraction.
2. Push to `dev`. Check versions, both builds, rollback and shared code parity in [Actions](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml). Verify desktop interactions separately. Review privacy, licensing and changes before fast-forwarding `main` to a verified stable commit.
3. Pushes only test. To publish desktop patch source, manually run Desktop compatibility on `main` with the exact approved `release_version`, such as `0.3.0`. Leave it empty to test only. The workflow checks both builds, tags, notes and SHA-256 of downloaded draft assets. Sign, verify and explicitly publish Android separately on a trusted machine.

## Backups and disk space

Git tracks source. Preserve local work before switching checkouts. The installer backs up existing profiles before upgrades. Launch triggers a background daily check. Always-on Linux machines can schedule `./install.sh maintenance` with a user timer. Only after enabling the timer, create an empty `maintenance-timer` file at the profile root to suppress launch checks. Remove the marker when disabling the timer.

- Local `snapshots-v1` includes the chat database, attachments, settings, pairing data, project context, memory and monitoring records. SQLite uses online backup. Each restore point is complete and shares compressed 128 KiB blocks. Keep the latest per day over seven calendar days plus protected snapshots before major upgrades. Run `backup-migration` before a manual migration. Restrict access to the profile as backups can include secrets. Keep separate backups of project files, OS keychains and external account directories, including an off-device copy.
- Run `backup` to capture the profile and `backup-list` to list IDs. Use `verify-backup` for the latest or specify an ID. Restore to a new directory only. Inspect the contents and exit the client before any live replacement. Once migration succeeds, take another `backup` and run `accept-migration --snapshot ID` to release the previous pin.
- Installs and maintenance retain current, previous and in-use builds. Only registered, fully verified older builds qualify. Unknown process state, unregistered builds or local edits prevent deletion. Windows requires `psutil` in the installer's Python for automatic removal. On Linux Android builders, schedule `python3 -B tools/android_cache.py --apply` weekly to prune selected temporary caches idle for over 30 days. Omit `--apply` to preview.

```sh
./install.sh cleanup-preview
./install.sh backup-list
./install.sh verify-backup --snapshot ID
./install.sh restore-backup --snapshot ID --destination /path/to/new-folder
```

On Windows, use `.\install.ps1 -Action restore-backup -Snapshot ID -Destination C:\Recovery\NewFolder`. Check `cleanup-preview` before running `cleanup` manually.

## Shared icons

The display name is `AgentWeave`. The [SVG](images/agent-weave.svg) supplies the close-up for Windows, Linux, Web and Android. The Android splash uses its full canvas. If the framing changes, update the [generator](../tools/icons.cjs) with it.

Only asset regeneration requires Node.js and `sharp@0.35.6`. Run `node tools/icons.cjs` from the repository root, then `node tools/icons.cjs --check` to verify the outputs. Regular builds use the checked-in assets.

## Optional Windows name, version and icon

New installations use the signed upstream runtime by default. To build a separate **unsigned** AgentWeave.exe with native Windows branding, run these commands in the checkout. Windows may report an unknown publisher. The signed upstream executable remains available in the release directory.

~~~powershell
npm ci --ignore-scripts --prefix windows/branding
$env:AW_WINDOWS_NATIVE = '1'
.\install.ps1 -Action install
Remove-Item Env:\AW_WINDOWS_NATIVE
~~~

Subsequent builds inherit the selected build's choice. Repeat npm ci after changing checkouts or lockfiles. To restore the signed runtime, use 0 for the install or roll back to a signed build. Existing portable packaging scripts can supply their own branded runtime. Review those scripts separately. The packager pins the upstream EXE digest. Recheck the PE resource layout and digest when upgrading Electron.

To enable native packaging in the Windows desktop tests, copy `windows/branding/package*.json` to an empty directory outside the checkout. Run `npm ci --ignore-scripts` there, set `AW_BRANDING_DEPS` to its absolute path and set `AW_TEST_WINDOWS_NATIVE=1` before running the desktop suite. Temporary builds exercise executable selection, rollback and rejection of damaged files.

## Channels and migration

Online updates require a clean official Git checkout. A channel switch requires a target branch that supports both channels. Rolling back selects the previous build for the next launch and keeps the source branch unchanged. Exit the running client normally before relaunching.

- Linux keeps its isolated profile by default. An existing customized installation may register a local manager for its own checkout. The [Linux adapter](../linux/managed.py) checks paths, ownership, permissions and the manager digest. Check symbolic links before retiring legacy directories.
- Existing Windows portable installations keep the sibling `app`, `tools`, `data` and shortcuts. Back up and audit local changes before placing a clean checkout in the original portable root at `repo`. A missing profile database stops installation. For standalone installations, consult the [setup guide](setup.md).
