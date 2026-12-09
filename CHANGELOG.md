# Drevan changelog

## Unreleased

### Added

- Curious Emporium stocks weapon and armor tiers through level 100 and two higher-capacity healing potions. Run `yarn db:migrate` before `yarn db:seed` to refresh an existing catalog and preserve owned equipment.
- The Conclave offers free attribute resets independently of class selection.
- Line casts at The Driftwater can update the cast count and report in place. Net casts and native forms are available with JavaScript disabled.
- GitHub Actions validates pull requests and changes to main on Linux. The checks include the compiled production process and browser accessibility tests.

### Changed

- Potion listings in The Quarters, Curious Emporium, and The Ruins show effective healing capacity and the Endurance bonus when present. Using a potion reports the actual HP restored.
- Swords and armor use numbered names from +1 to +15. The Conclave reset button enables when the confirmation box is checked on browsers with JavaScript.
- Inventory and Emporium item tables stack rows at narrower widths.
- All pages use typed server-rendered views. Existing routes, gameplay rules, saved characters, and sessions remain compatible.
- Builds include the browser modules and build identity in `dist/`. Startup logs show the version and, for clean checkouts, the Git commit. See the [release guide](docs/development/releases.md).

### Security

- The public homepage and login endpoint rate-limit requests by client IP. See the [authentication reference](docs/development/architecture.md#requests-authentication-and-sessions).
