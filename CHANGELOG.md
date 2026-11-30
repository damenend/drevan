# Drevan changelog

## Unreleased

### Added

- Curious Emporium stocks weapon and armor tiers through level 100 and two higher-capacity healing potions. Run `yarn db:seed` to refresh an existing catalog. This update adds no migration.
- The Conclave offers free attribute resets independently of class selection.
- Line casts at The Driftwater can update the cast count and report in place. Net casts and native forms are available with JavaScript disabled.
- GitHub Actions validates pull requests and changes to main on Linux. The checks include the compiled production process and browser accessibility tests.

### Changed

- All pages use typed server-rendered views. Existing routes, gameplay rules, saved characters, and sessions remain compatible.
- Builds include the browser modules and build identity in `dist/`. Startup logs show the version and, for clean checkouts, the Git commit. See the [release guide](docs/development/releases.md).
