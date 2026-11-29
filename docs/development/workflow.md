# Contributor workflow

Run commands from the repository root with the pinned Node version. [Package scripts](../../package.json) and repository configuration define the current tooling.

## Write and review changes

- Follow existing route, service, and view patterns. Use strict TypeScript and keep game state and report data typed. The [TypeScript configuration](../../tsconfig.json) uses NodeNext semantics.
- Use [Node's test runner](../../tests/) and strict assertions for tests in `tests/*.test.ts`. Use controlled rolls in combat tests. Prefer coverage that exercises the feature's normal entry point. `tsconfig.test.json` checks test types separately.
- Use TSDoc for functions whose contracts need explanation. Describe rules, prerequisites, side effects, and return values when they help callers. Add `@param` or `@returns` where the purpose is unclear. A short comment is enough for a simple route label.

## Formatting

Run `yarn format` to apply Prettier and `yarn format:check` to check the same files without writing. Both commands use the installed version from Yarn and share [Prettier configuration](../../.prettierrc.json) and [ignore rules](../../.prettierignore) with VS Code. Prettier uses two spaces and LF line endings and adds a final newline. Keep formatting exclusions for generated and local files in `.prettierignore`.

Open the repository root as a trusted workspace in VS Code or Bob and install the recommended Prettier and TypeScript extensions. Open `src/views/pages/game/FishingPage.tsx` and verify the status bar shows **TypeScript React**. Completion and hover should show the prop types on `ResourceMeter`. Save or use **Format Document** and compare with `yarn prettier --check src/views/pages/game/FishingPage.tsx`. The **Prettier** output channel should show the repository's `node_modules/prettier`, the same version as `yarn prettier --version`, and the repository configuration and ignore file.

For a new page, add a typed component under `src/views/pages/` and pass it to [`renderPage`](../../src/views/render.tsx) from its Express handler. Keep page-specific components alongside the page. Use `src/views/components/` when several pages share the same markup and prop contract. Use existing styles and native HTML links, buttons, and forms. Oxlint checks JSX keys and accessibility attributes in TSX. Run Chromium for keyboard and interaction checks.

Browser code lives in `src/client/` and uses DOM types without Node globals. Editors, TypeScript checks, and the browser build use the same [browser tsconfig](../../src/client/tsconfig.json). `yarn dev` builds the browser files and then watches the server, browser modules, and Sass. Each client entry compiles to `dist/client/<name>.js` and is served at `/js/<name>.js`. Use explicit `.js` suffixes for relative browser imports. The document renderer selects page-specific modules.

## Validate and build

See the [testing guide](testing.md) for targeted commands, disposable fixtures, and release checks.

| Command                         | What it does                                                                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn format`                   | Formats supported repository files. Review the diff for unrelated edits.                                                                          |
| `yarn format:check`             | Checks formatting for the same files without writing.                                                                                             |
| `yarn check`                    | Runs formatting checks, Oxlint, TypeScript checks, and tests.                                                                                     |
| `yarn test` / `yarn test:watch` | Runs tests once or reruns them as files change.                                                                                                   |
| `yarn test:a11y`                | Builds browser modules and runs Chromium and axe checks for UI changes. Follow the [browser setup and manual checks](../design/accessibility.md). |
| `yarn sass:build`               | Rebuilds tracked CSS and its source map. Include both when changing Sass.                                                                         |
| `yarn build`                    | Clears generated `dist/`, compiles server and browser modules, and rebuilds Sass.                                                                 |
| `yarn start`                    | Runs `dist/app.js` after a build. Keep `dist/` and `public/` available.                                                                           |

## Branches, pull requests, and CI

Use a branch and pull request for changes going into `main`. Reserve updates to `main` for pull request merges.

1. Start from the latest `origin/main` and create a branch for the change.
2. Run the relevant local checks, commit your work, and push your branch to GitHub.
3. Open a pull request targeting `main`. Keep related commits in the same PR. CI runs when you open it and when you push more commits to its branch.
4. Wait for the `validate` job in the **CI** workflow to pass before merging. If it fails, open the failed step, fix the issue on your branch, and push again. After merging, CI checks the result on `main`. Check that run before selecting a release commit.

A push to a feature branch triggers CI when that branch has an open pull request. A direct push to `main` triggers CI after the change has landed. To enforce the merge workflow, configure GitHub branch protection for `main` to require a pull request and a passing `validate` check. [CI workflow](../../.github/workflows/ci.yml)

## Git hooks and commits

Run `yarn hooks:install` once per clone. The installer preserves existing hook configurations. Vault Radar runs the executable [pre-commit hook](../../.husky/pre-commit) directly. For another hook setup, configure it to invoke that hook or run `yarn check` before committing. The hook checks staged whitespace and runs the check suite. Leave secret scanning enabled.

Use short Conventional Commit subjects such as `feat: apply equipped item stat modifiers`. Add a body when it explains why behavior changed or what someone needs to do after pulling.

## Update Node or dependencies

- `yarn node:update` installs the latest Node LTS through nvm and updates `.nvmrc`. Run `nvm use` in your shell afterward and follow [Corepack setup](getting-started.md#run-drevan-locally) if needed.
- `yarn deps:update` updates direct dependencies and dev dependencies to the registry's latest releases and installs them. `yarn deps:refresh` also reinstalls from a clean `node_modules/` directory and runs `yarn check`.
- Review manifest and lockfile changes before committing. Latest releases can include breaking upgrades. If checks fail, inspect the manifest diff and use a command such as `yarn up 'package-name@^2.4.0'` to restore a known range, then recheck.
- `yarn clean` deletes and reinstalls `node_modules/`. If Yarn cannot find the dependency state file, run `yarn install` directly.

## Maintain documentation

Use the [ownership map](../README.md#information-ownership) when gameplay, architecture, or contributor workflows change. Keep one descriptive H1, sentence-case headings, relative repository links, and language identifiers on code fences. Introduce procedures with prerequisites and put irreversible consequences before the command. Keep historical measurements tied to their tested revision or fixtures.

Run `yarn docs:audit` for an on-demand Codex review of staged, unstaged, and relevant unignored new files. It uses the project-local CLI and its [audit prompt](../../scripts/docs-audit.txt). Authenticate with `yarn codex login` if needed. Review all resulting edits with `git status --short` and `git diff`, including any newly created documents. The audit leaves staging and committing to the contributor. `yarn docs:agents` is a compatibility alias.
