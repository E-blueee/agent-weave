# Maintaining both desktop builds

[中文版](maintenance.zh-CN.md) · [Versions](../versions.json) · [Feature map](../common/features/catalog.json) · [Changes](../CHANGELOG.md)

Develop on `dev`. Put reusable logic in `common/shared`, interface changes in `common/ui`, translations in `common/i18n`, and client contracts in `common/protocol`. Keep host integration in `linux` and `windows`. The [Android source and signing guide](../mobile/android/README.md) live in this repository. Credentials, local integrations and signing keys stay on the user's machine.

## Versions and releases

1. Maintain desktop and Android metadata in [versions.json](../versions.json). CI checks that the compatibility file `VERSION` mirrors the desktop version. Use `X.Y.Z-dev.N` for development. For a stable release, bump to `X.Y.Z` and update both READMEs and the change log. Android can ship independently with an increasing build number.
2. Use Node.js 24. Install jsdom@30.1.0 and typescript@6.0.3 outside the checkout and point `JSDOM` and `TS` at the respective package directories. Run `python -B tests/desktop.py --download` on the target host or replace `--download` with `--source PATH` to reuse an unmodified upstream extraction.
3. Push to `dev` and check both native builds, rollback tests and shared output parity in [Actions](https://github.com/E-blueee/agent-weave/actions/workflows/desktop.yml). Verify desktop interactions separately. Review the changes, privacy and licensing before fast-forwarding `main` to a verified commit.
4. A new stable version on the public `main` branch triggers patch source packaging after parity passes. The workflow downloads the draft assets and checks SHA-256 before publishing. Desktop installers fetch and verify the upstream app. Sign and verify Android releases separately on a trusted machine. Keep keys out of Git.

## Channels and migration

Online updates require a clean official Git checkout. A channel switch requires a target branch that supports both channels. Rolling back selects the previous build for the next launch and keeps the source branch unchanged. Exit the running client normally before relaunching.

- Linux keeps its isolated profile by default. An existing customized installation may register a local manager for its own checkout. The [Linux adapter](../linux/managed.py) checks paths, ownership, permissions and the manager digest. Check symbolic links before retiring legacy directories.
- Existing Windows portable installations keep the sibling `app`, `tools`, `data` and shortcuts. Back up and audit local changes before placing a clean checkout in the original portable root at `repo`. A missing profile database stops installation. For standalone installations, consult the [setup guide](setup.md).
