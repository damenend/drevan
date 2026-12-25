# Run Drevan locally

These steps set up a local development server with a fresh item catalog. Run commands from the repository root.

1. Install Git and `nvm`, then select the project Node version from [`.nvmrc`](../../.nvmrc). On a new machine, run `nvm install` first.

   ```sh
   nvm use
   node --version
   ```

2. Set up Yarn through Corepack. If the selected Node installation has no `$NVM_BIN/corepack`, run `npm install --global corepack@0.36.0` under that Node version first. This matches the [CI workflow](../../.github/workflows/ci.yml). Corepack selects the Yarn version in [`package.json`](../../package.json), and `--immutable` keeps the dependency lockfile fixed during setup.

   ```sh
   "$NVM_BIN/corepack" enable yarn
   yarn install --immutable
   ```

3. Check for existing settings and saves first. Run `test -e .env || cp .env.example .env`. Check exported variables too, since they take precedence over the file. Leave `DATABASE_URL=./data/game.sqlite` for local development. For a disposable session store set `SESSION_DB_PATH=./data/sessions.sqlite` in the fresh file. Keep the two database paths distinct. The listener defaults to `127.0.0.1:3000`. An existing `.env` may already have local settings you want to keep.
4. Follow [Set up a fresh local database](database.md#set-up-a-fresh-local-database) to create `data/`, migrate a fresh file and seed the items. If a save already exists, use a separate checkout and fresh paths for this walkthrough. Signup requires both the seeded Lesser Potion and Revival Potion.
5. Start the app, browser TypeScript, and Sass watchers.

   ```sh
   yarn dev
   ```

6. Open [Drevan on port 3000](http://127.0.0.1:3000/) or the port printed by the server. Create a test account and check that it opens The Quarters with three Lesser Potions and one Revival Potion. Check the inventory to confirm the quantities. Stop the watchers with Ctrl+C.

Before your first commit, [check which Git hooks run](workflow.md#git-hooks-and-commits). Use [database troubleshooting](database.md#troubleshooting) for connection or migration errors and the [contributor workflow](workflow.md) for checks and build commands.
