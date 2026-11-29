# Contributor workflow

Run commands from the repository root with the pinned Node version. [Package scripts](../../package.json) and repository configuration define the current tooling.

## Write and review changes

- Follow existing route, service, and view patterns. Use strict TypeScript and keep game state and report data typed. The [TypeScript configuration](../../tsconfig.json) uses NodeNext semantics.
- Use [Node's test runner](../../tests/) and strict assertions for tests in `tests/*.test.ts`. Use controlled rolls in combat tests. Prefer coverage that exercises the feature's normal entry point. `tsconfig.test.json` checks test types separately.
- Use TSDoc for functions whose contracts need explanation. Describe rules, prerequisites, side effects, and return values when they help callers. Add `@param` or `@returns` where the purpose is unclear. A short comment is enough for a simple route label.

## Formatting

Run `yarn format` to apply Prettier and `yarn format:check` to check the same files without writing. Both commands use the installed version from Yarn and share [Prettier configuration](../../.prettierrc.json) and [ignore rules](../../.prettierignore) with VS Code. Prettier uses two spaces and LF line endings and adds a final newline. Keep formatting exclusions for generated and local files in `.prettierignore`.

Format EJS by hand with two spaces, LF line endings, and a final newline. The [recommended EJS syntax extension](../../.vscode/extensions.json) adds highlighting in VS Code's HTML language mode. Prettier handles both format-on-save and **Format Document**, and its ignore rules skip EJS in the editor and in both Yarn commands. The workspace disables the built-in HTML formatter and EJS Beautify's formatter registration. Both the bundled and current CLI versions of js-beautify changed rendered whitespace around EJS trimming delimiters in a test fixture. The Prettier EJS plugin also failed on templates with conditionals inside opening tags.

In VS Code, open the repository root as a trusted workspace after installing dependencies and the recommended Prettier and EJS syntax extensions. Run **Developer: Reload Window** after switching from the old EJS Beautify setup. To verify formatting, run `yarn format`, then explicitly format and save a TypeScript or Sass file and confirm the diff stays the same. The **Prettier** output channel should show the repository's `node_modules/prettier`, the same version as `yarn prettier --version`, and the repository configuration and ignore file. For TSX, open `src/views/pages/game/FishingPage.tsx`, verify the status bar shows **TypeScript React**, and check that completion and hover show the prop types on `ResourceMeter`. Compare **Format Document** or save with `yarn prettier --check src/views/pages/game/FishingPage.tsx`. Open an EJS template and confirm the status bar shows **HTML** and highlights both tags and EJS expressions. Add a blank line between blocks, run **Format Document** (Option+Shift+F on macOS), and save. Confirm only the blank line changed, then undo the edit.

VS Code's HTML mode validates embedded CSS before EJS renders. The workspace disables that check so expressions such as the Ruins map's `grid-area` do not produce CSS syntax diagnostics. Standalone CSS and SCSS validation is enabled.

## Validate and build

See the [testing guide](testing.md) for targeted commands, disposable fixtures, and release checks.

| Command                         | What it does                                                                                                                    |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `yarn format`                   | Formats supported repository files. Review the diff for unrelated edits.                                                        |
| `yarn format:check`             | Checks formatting for the same files without writing.                                                                           |
| `yarn check`                    | Runs formatting checks, Oxlint, TypeScript checks, and tests.                                                                   |
| `yarn test` / `yarn test:watch` | Runs tests once or reruns them as files change.                                                                                 |
| `yarn test:a11y`                | Runs separate Chromium and axe checks for UI changes. Follow the [browser setup and manual checks](../design/accessibility.md). |
| `yarn sass:build`               | Rebuilds tracked CSS and its source map. Include both when changing Sass.                                                       |
| `yarn build`                    | Compiles TypeScript to `dist/` and rebuilds Sass.                                                                               |
| `yarn start`                    | Runs `dist/app.js` after a build. Keep `src/views/` and `public/` available.                                                    |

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
