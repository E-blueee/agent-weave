# Maintaining both desktop builds

[中文版](maintenance.zh-CN.md) · [Versions](../versions.json) · [Feature map](../common/features/catalog.json) · [Changes](../CHANGELOG.md)

Develop on `dev`. Put reusable logic in `common/shared`, interface changes in `common/ui`, translations in `common/i18n`, and client contracts in `common/protocol`. Keep host integration in `linux` and `windows`. The mobile directories hold the Android preview source and the paired-desktop update protocol. This channel publishes source only and ships no installers.

1. Keep the feature map, VERSION, version manifest and change log in sync. Review changed files for local paths, account data and credentials. Use clean demo workspaces for screenshots.
2. On either host, run `python -B tests/desktop.py --download` with the installation dependencies. To reuse a clean extracted upstream tree, replace `--download` with `--source PATH`.
3. Check both native builds and the shared output comparison in [Actions](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml). The tests exercise installation and rollback in temporary folders. Verify desktop interactions separately.
4. Advance `main` to a verified commit. Publish only approved source files, paired documentation and reviewed screenshots.
