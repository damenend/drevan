# Contributor workflow

Run commands from the repository root with the pinned Node version. [Package scripts](../../package.json) and repository configuration define the current tooling.

## Planning, implementation and review

The maintainer can assign any of these tasks directly. For a small fix, one sentence describing the expected behavior may be enough.

1. **ChatGPT prepares the brief.** Identify the player or contributor problem, base branch, owning reference, expected behavior, exclusions and observable acceptance examples. Flag decisions that affect saved data or game rules.
2. **Codex implements.** Use the [Drevan implementation skill](../../.agents/skills/drevan-implementation/SKILL.md) by invoking `$drevan-implementation` when available or reading the file directly. Return the tested revision, changes, commands, results, known gaps and deployment implications. Distinguish proposed work from completed changes.
3. **ChatGPT reviews independently.** Compare the actual base and head revisions. Follow a successful and a failed request where relevant. For each finding give the affected file and line, evidence, consequence and smallest useful correction. Separate blocking findings, optional improvements and open questions. Say when no blocker was found and identify missing evidence. Review fixes against the new head. For a read-only saved-format review, inspect candidate reads of existing saves, previous-release reads of candidate-written saves, and evidence that unsupported saves are preserved and players have a reachable recovery action. Report gaps and leave repository files unchanged.
4. **The maintainer decides.** Record the disposition. For milestone merges, verify the PR and merge SHA on the integration branch before updating the roadmap. Passing checks alone cannot accept a milestone or authorize deployment.

For example, a brief for a gear preview could require the displayed maximum HP to match the result of equipping the item. Codex would demonstrate both results on the same disposable character. The reviewer would check an empty slot and a capped bonus as counterexamples.

### What to include in a handoff

Use only the fields that affect the task. A brief should tell the implementer what would demonstrate success.

- **Brief** — State the goal and base branch, link the owning rule, give an example of success and a failure to guard against, and list exclusions or decisions still open.
- **PR** — Explain the problem, what changed and why. Include evidence for the examples, known gaps and deployment implications. Link the owning documentation. Mark manual checks that have not run.
- **Review** — Identify the revisions compared, list blockers with source references and observable consequences, then separate suggestions and decisions for the maintainer. State which evidence was verified independently.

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
| `yarn dev`                      | Builds browser modules and watches server code, browser code, and Sass during local work. The server prints its loopback address.                 |
| `yarn format`                   | Formats supported repository files. Review the diff for unrelated edits.                                                                          |
| `yarn format:check`             | Checks formatting for the same files without writing.                                                                                             |
| `yarn check`                    | Runs formatting checks, Oxlint, TypeScript checks, and tests.                                                                                     |
| `yarn test` / `yarn test:watch` | Runs tests once or reruns them as files change.                                                                                                   |
| `yarn test:a11y`                | Builds browser modules and runs Chromium and axe checks for UI changes. Follow the [browser setup and manual checks](../design/accessibility.md). |
| `yarn sass:build`               | Rebuilds tracked CSS and its source map. Include both when changing Sass.                                                                         |
| `yarn build`                    | Clears generated `dist/`, compiles server and browser modules, and rebuilds Sass.                                                                 |
| `yarn start`                    | Runs `dist/app.js` after a build. Keep `dist/` and `public/` available.                                                                           |

Run `yarn check` before committing. Each stage must succeed, ending with a Node test summary with zero failures. For a single rule or request under investigation, start with the [focused test commands](testing.md#choose-the-smallest-useful-test). For a release, use the [clean candidate checklist](testing.md#before-a-release), which also verifies the compiled production process. Use [database development](database.md) to choose between migrations and catalog refreshes. Dependency and runtime maintenance have their own commands below.

## Branches, pull requests, and CI

Use a branch and pull request for changes going into `main`. Reserve updates to `main` for pull request merges.

For a milestone with a designated integration branch, use that branch as the base and PR target instead. See [Ruins V2 integration](../planning/ruins-v2-implementation-roadmap.md#integration-and-approval). The following steps describe the normal main branch flow.

1. Start from the latest `origin/main` and create a branch for the change.
2. Run the relevant local checks, commit your work, and push your branch to GitHub.
3. Open a pull request targeting `main`. Keep related commits in the same PR. CI runs when you open it and when you push more commits to its branch.
4. Wait for the `validate` job in the **CI** workflow to pass before merging. If it fails, open the failed step, fix the issue on your branch, and push again. After merging, CI checks the result on `main`. Check that run before selecting a release commit.

A push to a feature branch triggers CI when that branch has an open pull request. A direct push to `main` triggers CI after the change has landed. To enforce the merge workflow, configure GitHub branch protection for `main` to require a pull request and a passing `validate` check. [CI workflow](../../.github/workflows/ci.yml)

### Verify generated Sass outputs

After `yarn build`, CI checks that `public/css/main.css` and `public/css/main.css.map` are both tracked and match the checked-out commit. The check fails if either output is untracked, missing, or differs after regeneration.

Run `yarn sass:build` to regenerate the pair. Use `git status --short -- public/css/main.css public/css/main.css.map` to spot untracked or missing files and `git diff HEAD -- public/css/main.css public/css/main.css.map` to review changes to tracked files. Add any missing outputs and commit the regenerated changes with the Sass source. Intentional local changes to the outputs will show as differences from `HEAD` until committed.

### Review application deployment compatibility

In each application-code PR, add a short **Deployment compatibility** entry. State whether the change is eligible for automation or requires a controlled update, with the reason and the checks you ran. Authors identify changed persisted identifiers, values, states, or serialized formats and any migration, catalog refresh, session reset, conversion or backfill. Reviewers confirm both that the candidate reads existing saves and sessions and that the previous release can read what the candidate writes before rollback. A compatible change can say, for example, that an existing Dominion dummy now awards a different amount of XP using the same stored fields and valid values.

If an otherwise eligible change alters the persistence contract or rollback is uncertain because of it, [advance the persistence marker](deployment-automation.md#mark-a-persistence-transition) and plan a controlled update. CI checks the code and supplies verification evidence. The declaration and passing CI never override the installed path classifier or its comparison with the active release. [Eligibility matrix](deployment-automation.md#deployment-eligibility)

## Git hooks and commits

Run `yarn hooks:install` once per clone. The installer preserves existing hook configurations. Vault Radar runs the executable [pre-commit hook](../../.husky/pre-commit) directly. For another hook setup, configure it to invoke that hook or run `yarn check` before committing. The hook checks staged whitespace and runs the check suite. Leave secret scanning enabled.

Use short Conventional Commit subjects such as `feat: apply equipped item stat modifiers`. Add a body when it explains why behavior changed or what someone needs to do after pulling.

## Update Node or dependencies

- Dependabot checks Yarn packages and GitHub Actions monthly. It groups routine Yarn patch updates and opens individual pull requests for other updates. Review the manifest or workflow diff, any lockfile changes, and the upstream release notes before merging. Confirm that both `validate` and `dependency-review` pass. GitHub generates Actions vulnerability alerts only for version tags, so routine update PRs also help track new releases of Drevan's commit-pinned Actions. [Dependabot configuration](../../.github/dependabot.yml) · [GitHub Actions dependency security](https://docs.github.com/en/actions/reference/security/secure-use#monitoring-the-actions-in-your-workflows)
- The `dependency-review` job checks packages introduced by a pull request and fails on known vulnerabilities rated high or critical. Dependabot alerts monitor the default branch, and security updates try to open a fix PR when a patched version is available. [Dependency Review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review) · [Dependabot security updates](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependabot-security-updates)
- For a targeted update, use a command such as `yarn up 'package-name@^2.4.0'` and run `yarn check`. Use `yarn deps:audit` to check the full Yarn dependency tree against the npm advisory database. If Yarn cannot find the dependency state file, run `yarn install --immutable`.
- When a Dependabot security update fails, use `yarn why -R <package>` to find which dependencies bring it in. Compare their published version ranges and any Yarn resolutions with the advisory's patched range. If the current ranges already allow a fix, use `yarn up -R <package>` to refresh the lockfile. If a range blocks the fix, look for an updated parent dependency and record any remaining exposure while waiting for upstream support. [Dependabot troubleshooting](https://docs.github.com/en/code-security/reference/supply-chain-security/troubleshoot-dependabot/dependabot-errors)
- `yarn node:update` installs the latest Node LTS through nvm and updates `.nvmrc`. Run `nvm use` in your shell afterward and follow [Corepack setup](getting-started.md#run-drevan-locally) if needed.

### Dependency exposure during installs

Use `yarn why -R <package>` to trace a finding and `yarn deps:audit --environment production` to see whether it appears in the production dependency tree. A finding in that tree can come from an install script. Check which code actually calls the package and what supplies its input.

- `cross-spawn` comes from `argon2 → cross-env`. Argon2's installer uses it to run a fixed command, while the sign-in and signup routes pass passwords to Argon2's native hashing API. The three advisories on `7.0.6`, including the critical one, require Windows. They do not affect the Linux deployment, but Windows developer installs still warrant the lockfile update to `7.1.2`. [Critical cross-spawn advisory](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
- `argon2`, `better-sqlite3` and Sass's file watcher share `node-gyp`. Updating it to `13.2.0` moved the locked archive reader from `tar` `7.5.22` to `8.1.12` within the supported range `^8.0.2`. Gameplay routes never pass player input to `tar`. During installation, a native source build can extract Node headers before the download checksum is verified. Use the official Node distribution or an approved mirror. After updating either package, rerun both audits and build a native module from source with the project's `node-gyp` and an empty `--devdir`. Confirm the header download, extraction and checksum match, then load and test the new binary. A prebuilt module or cached headers can skip extraction. [Deployment install steps](deployment.md#3-install-locked-dependencies-and-build) · [node-gyp 13.2.0 release](https://github.com/nodejs/node-gyp/releases/tag/v13.2.0)

### GitHub setup

1. Under [Settings → Advanced Security](https://github.com/damenend/drevan/settings/security_analysis), verify **Dependency graph** is enabled, then enable **Dependabot alerts** and **Dependabot security updates** if they are off. These settings control vulnerability monitoring and fix PRs. [GitHub setup guide](https://docs.github.com/en/code-security/getting-started/quickstart-for-securing-your-repository)
2. Merge the Dependabot configuration into `main` to activate monthly version updates. Under **Insights → Dependency graph → Dependabot**, verify that the `npm` and `github-actions` update jobs are listed. Use **Check for updates** to trigger a run if needed. [Version update setup](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configure-version-updates)
3. After `dependency-review` first passes on a pull request, add it as a required status check alongside `validate` in the branch rule for `main` if you want GitHub to enforce it before merging. [Required status checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches#require-status-checks-before-merging)

## Maintain documentation

Use the [ownership map](../README.md#information-ownership) when gameplay, architecture, or contributor workflows change. Keep one descriptive H1, sentence-case headings, relative repository links, and language identifiers on code fences. Introduce procedures with prerequisites and put irreversible consequences before the command. Keep historical measurements tied to their tested revision or fixtures. Explain what a system does before its implementation details, define unfamiliar terms with a Drevan example, and identify where commands run and what success looks like. Label actual behavior, approved direction, examples, open decisions, and historical evidence where a reader might otherwise confuse them. Link to the owning guide when another page already explains the rule.

Run `yarn docs:audit` for an on-demand Codex review of staged, unstaged, and relevant unignored new files. It uses the project-local CLI and its [audit prompt](../../scripts/docs-audit.txt). Authenticate with `yarn codex login` if needed. Review all resulting edits with `git status --short` and `git diff`, including any newly created documents. The audit leaves staging and committing to the contributor.
