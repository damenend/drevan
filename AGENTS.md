# Drevan repository instructions

Drevan is a server-rendered, text-driven science-fantasy RPG with an early-2000s browser-game aesthetic. Work from the repository root and use the Node version in [`.nvmrc`](.nvmrc). Inspect [`package.json`](package.json), the relevant configuration, and the existing routes, services, schema, templates, and tests before editing.

## Who owns the task

- **ChatGPT** normally plans milestones, explores trade-offs, writes acceptance criteria and independently reviews the resulting diff. A planning or review request stays read-only unless the maintainer asks for edits.
- **Codex** normally implements the scoped change, writes tests, updates affected references and reports evidence. Use [drevan-implementation](.agents/skills/drevan-implementation/SKILL.md) for that workflow. Self-checks support independent review. A clear request can go straight to implementation.
- **The maintainer** decides game rules, resolves material scope conflicts, accepts milestones and authorizes release actions. Follow an explicit assignment when roles differ. Model names and reasoning settings are personal preferences.
- Use the [handoff guide](docs/development/workflow.md#planning-implementation-and-review) for larger changes. Confirm the target from the task and owning roadmap. Ruins V2 PRs target `epic/ruins-v2` under its [integration rules](docs/planning/ruins-v2-implementation-roadmap.md#integration-and-approval).

## Active initiative

The maintainer accepted ENG.6. The [Foundations pause](docs/planning/engineering-foundations-roadmap.md#eng6d-clearance) lifts only upon verified integration of ENG.6d into `epic/ruins-v2`. Check the integration evidence first. Then follow the [Ruins V2 roadmap](docs/planning/ruins-v2-implementation-roadmap.md#r28a-follow-up-order) on that branch. Equipment comparison needs separate scope and review. The epic stays off alpha pending release checks and explicit approval.

## Implementation and data integrity

- Prefer small, focused changes. Reuse existing gameplay rules and UI patterns. Check the owning reference, tests and source before raising an unresolved decision. Avoid unrelated files, dependencies, refactors, and generated changes.
- Name values by their gameplay meaning and units. Keep input parsing, rule decisions, persistence and display formatting easy to trace. Extract a shared rule when callers must agree. Keep page-specific presentation local. Explain unusual constraints and side effects where a new contributor will encounter them.
- Validate and constrain inputs on the server. Use [`parseFormInteger`](src/utils/parse-form-integer.ts) for submitted nonnegative integers and apply route-specific bounds. Derive prices, rewards, ownership, and stats from trusted data. Use Drizzle's parameterized operations and transactions for changes that must succeed together.
- Preserve session and authorization boundaries, including the [game router's](src/routes/game/index.tsx) sign-in and expedition guards. Use [`renderError`](src/middleware/errors.tsx) for shared HTTP errors and keep messages safe for players.
- Check migrations, seed data, existing rows, constraints, and dependent queries for schema changes. Keep migrations and Yarn's lockfile in Git. Keep secrets, local SQLite data, and dependencies out of commits. Update `.env.example` when configuration changes, using placeholders for secrets.
- Pass typed props to TSX pages and rely on React text escaping. Use typed components, semantic HTML, stable behavior hooks, and the shared number formatter for gameplay displays. Keep forms and calculation data numeric and ungrouped.
- Ask before destructive database operations, data resets, force-pushes, or history rewrites. Preserve Git hooks and secret scanning.

## Validation and collaboration

- Follow the [handoff and approval workflow](docs/development/workflow.md#planning-implementation-and-review). ChatGPT plans and reviews independently. Codex implements and verifies with the [Drevan skill](.agents/skills/drevan-implementation/SKILL.md). Direct small assignments are welcome. Leave read-only reviews unchanged.
- Use [feature PRs](docs/development/workflow.md#branches-pull-requests-and-ci) targeting `epic/ruins-v2` for Engineering Foundations and Ruins V2, otherwise `main` unless another target is designated. Require green `validate` and `dependency-review` on the current comparison. The maintainer owns product decisions, acceptance, publication, merge and release separately.
- When opening a pull request, write a detailed body for a junior developer. Start with the goal and why the change is needed. Explain every substantive change, grouping related edits so readers can follow how they fit together. Describe how you verified the work, what remains unverified, and any setup, migration, deployment, or rollout steps the reviewer needs to know. Explain unfamiliar terms when they first appear and link to relevant issues or docs when they add context.
- Use [the contributor workflow](docs/development/workflow.md) for commands. Run `yarn check` and run `yarn test:a11y` for player-facing UI changes. Rebuild with `yarn sass:build` for Sass changes and keep the tracked stylesheet and map together.
- Follow the [formatting workflow](docs/development/workflow.md#formatting) and preserve whitespace that affects rendered output.
- Explain backend, database, API, and game-design decisions in plain language for a frontend developer. Explain what changed, why, and which trade-offs matter. Use short examples and TSDoc where a function's signature leaves a rule, side effect, or contract unclear. Review nearby comments when behavior changes.
- Update the documentation that owns affected gameplay, architecture, design, or workflows. The optional `yarn docs:audit` can edit files. Avoid nested or read-only invocations. Use the [ownership and status conventions](docs/README.md#information-ownership) to distinguish implemented behavior, approved designs, proposals, and historical evidence. Review proposed edits before staging.
- In the handoff, name affected files, summarize verification and limitations, and suggest a short Conventional Commit. When asked to commit, follow the [hook and staging checks](docs/development/workflow.md#git-hooks-and-commits), use the staged diff and report the actual subject and hash.

## Documentation by task

Open the references for the task at hand. The [documentation index](docs/README.md) maps the rest of the project.

| Task                                                          | Start here                                                                                                                                              |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routes, sessions, services, rendering, or test infrastructure | [Architecture](docs/development/architecture.md)                                                                                                        |
| Schema, migrations, or catalog updates                        | [Database development](docs/development/database.md)                                                                                                    |
| Stats, progression, or battles                                | [Character progression](docs/gameplay/character.md) and [combat](docs/gameplay/combat.md)                                                               |
| Items, gear, trade, or healing                                | [Inventory and economy](docs/gameplay/economy.md)                                                                                                       |
| Fishing, expeditions, or other playable activities            | [Activities](docs/gameplay/activities.md) and [The Ruins](docs/gameplay/ruins.md)                                                                       |
| Components and styling                                        | [Design system](docs/design/design-system.md)                                                                                                           |
| Semantics, keyboard interaction, and browser checks           | [Accessibility](docs/design/accessibility.md)                                                                                                           |
| Player-facing copy                                            | [Writing guide](docs/world/writing-guide.md) and [terminology](docs/world/terminology.md)                                                               |
| Setting and fictional claims                                  | [Lore](docs/world/lore.md)                                                                                                                              |
| Durable game-design principles or milestone decisions         | [Gameplay philosophy](docs/planning/gameplay-philosophy.md), [roadmap](docs/planning/roadmap.md), and [open questions](docs/planning/open-questions.md) |
| V2 progression, aptitude, class, or itemization design        | [V2 design record](docs/planning/character-progression-and-itemization-v2.md)                                                                           |
| Original V2 milestones and historical acceptance              | [V2 implementation roadmap](docs/planning/v2-implementation-roadmap.md)                                                                                 |
| Ruins V2 scope, branch and release gates                      | [Ruins design](docs/planning/ruins-v2.md) and [implementation roadmap](docs/planning/ruins-v2-implementation-roadmap.md)                                |
