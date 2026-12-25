# Deploy Drevan to DigitalOcean

The [hourly protection plan](deployment-automation.md#hourly-protection-and-activation-plan) is integrated on the epic. Installation and activation need separate approval. Installed coverage remains unknown. Keep the stopped game and session backup for each update. Check the [emergency card](deployment-recovery.md#emergency-card) before recovery.

Use this guide to set up private solo staging on one DigitalOcean Droplet. Tailscale supplies the HTTPS hostname, so you can play from your Mac or from your phone on cellular. Keep access limited to your own Tailscale identity and devices during this phase.

## Start here

1. [Check the release and prerequisites](#before-you-begin). This covers Gate 1.
2. [Create the Droplet](#creating-your-first-digitalocean-droplet), [connect over SSH](#connecting-to-your-server-for-the-first-time), and [prepare the server](#preparing-and-securing-your-server). Gate 2 passes when you can reconnect as the operator and the public firewall is restricted.
3. [Deploy the approved commit](#performing-your-first-deployment), then [verify private access and saved progress across restart and reboot](#accessing-drevan-from-your-phone). Record the results against that SHA to close Gate 3.

### How to follow this guide

- Keep one terminal tab on your Mac and another connected to the Droplet. Each command block says where it runs.
- Replace example values such as `DROPLET_IP` and `PASTE_FIRST_COMMIT_ID` with your own values. Keep shell variables such as `"$RELEASE"` as written. They refer to values you set earlier in that terminal.
- Run commands in order. Lines ending in `&&` continue only when the previous command succeeds. If a check fails, stop at that step and use [troubleshooting](deployment-recovery.md).
- Use the [reference](#reference) to look up paths and unfamiliar terms.

GitHub Actions runs [CI checks](releases.md#verify-the-release-in-ci). Deployment is manual. Solo staging starts when Gate 3 passes. Use the [update and rollback guide](deployment-updates.md) for later releases and the [recovery and maintenance guide](deployment-recovery.md) to protect your playtest save. External invitations are deferred. [Roadmap gates](../planning/roadmap.md#alpha-deployment-gates)

## Before You Begin

Have these ready:

- A Mac with a working Drevan checkout and GitHub access.
- A DigitalOcean account with MFA and a Tailscale account.
- An iOS or Android phone.
- An encrypted backup folder on your Mac or an encrypted external drive that you can read back.

This guide uses one Ubuntu 24.04 LTS x64 Droplet. Check the [monthly price](https://www.digitalocean.com/pricing/droplets) before creating it and confirm your [Tailscale plan](https://tailscale.com/docs/account/manage-plans/free-plans-discounts).

**Complete Gate 1 before deploying a live app.** Run the [release checks](testing.md#before-a-release) on the commit you plan to deploy. The application listens on loopback, stores sessions separately from game data, and uses secure cookies behind the local HTTPS proxy. The [solo staging report](../audits/2026-11-30-solo-staging.md#release-verification) records the verified commit and CI run. Test the actual Serve URL during the first manual deployment.

If the deployment commit differs from the verified commit, use a clean checkout of the new candidate to run the full release checklist, including the compiled restart test. Use the versions pinned in `.nvmrc` and `package.json`. Verify the hosted CI run and record the full commit ID on GitHub's approved branch (`main` in this guide).

**Verification checklist**

- [ ] The selected release satisfies Gate 1 and its runtime settings are confirmed against the release.
- [ ] Checks and build pass with the pinned tools. The approved commit is in GitHub and its full ID is recorded.

## Creating Your First DigitalOcean Droplet

1. **Run on your Mac.** Create an SSH key (a credential for connecting to the server). Choose a passphrase. If this filename exists, reuse the intended key or choose another filename. Upload only the `.pub` file.

   ```sh
   mkdir -p ~/.ssh
   chmod 700 ~/.ssh
   ssh-keygen -t ed25519 -f ~/.ssh/drevan_alpha -C drevan-alpha-operator
   cat ~/.ssh/drevan_alpha.pub
   ```

2. **In DigitalOcean**, choose **Create Droplet**. Select a nearby region, Ubuntu 24.04 LTS x64, and a shared-CPU Basic plan around 2 GiB. Name it `drevan-alpha`, select SSH-key authentication, and add the public key you just created. Review the price and add-ons, create the Droplet, and record its public IPv4 address. Leave IPv6 off for this walkthrough. [DigitalOcean instructions](https://docs.digitalocean.com/products/droplets/how-to/create/)
3. **In DigitalOcean**, create and attach a Cloud Firewall. Allow inbound TCP 22 only from your current public IPv4 address with `/32` appended. Find that address using your router's WAN address or another trusted source (not your Mac's local Wi-Fi IP). Allow outbound traffic. Remove broad inbound rules; do not open public ports 80, 443 or 3000. If your public IP changes, update the SSH rule. [Cloud Firewall instructions](https://docs.digitalocean.com/products/networking/firewalls/how-to/create/)

**Verification checklist**

- [ ] The control panel shows the active Droplet, public IPv4, and selected SSH key.
- [ ] The firewall is attached and only your approved IPv4 source can open public TCP 22.

## Connecting to Your Server for the First Time

SSH lets you run terminal commands on the Droplet from your Mac. Before connecting, open the Droplet's console in DigitalOcean and run `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. Record the fingerprint. If the normal console is unavailable, use the [Recovery Console](https://docs.digitalocean.com/products/droplets/how-to/recovery/recovery-console/). Compare the fingerprint when SSH asks whether to trust the server; accept only a match. If it ever changes unexpectedly, verify why before accepting. [DigitalOcean console instructions](https://docs.digitalocean.com/products/droplets/how-to/connect-with-console/)

**Run on your Mac**

```sh
ssh -i ~/.ssh/drevan_alpha root@DROPLET_IP
```

**Run on your DigitalOcean Droplet** in that SSH terminal.

```sh
hostname
whoami
pwd
cat /etc/os-release
```

**Expected:** `drevan-alpha`, `root`, `/root` and Ubuntu 24.04. You are now running commands on the Droplet. Type `exit` to return to your Mac. If SSH times out, check the IP and Cloud Firewall. If you see `Permission denied (publickey)`, check the username and selected SSH key.

**Verification checklist**

- [ ] The SSH fingerprint matches the one independently obtained from the Droplet.
- [ ] The server shell shows Ubuntu 24.04 and you can distinguish it from a Mac shell.

## Preparing and Securing Your Server

1. **Run on the Droplet as root.** Create your regular administrator account. Choose a strong password for `sudo` when prompted. Keep this root terminal open until you verify the new login.

   ```sh
   adduser operator
   usermod -aG sudo operator
   install -d -m 700 -o operator -g operator /home/operator/.ssh
   install -m 600 -o operator -g operator /root/.ssh/authorized_keys /home/operator/.ssh/authorized_keys
   ```

2. **Run on your Mac**, in a second tab: `ssh -i ~/.ssh/drevan_alpha operator@DROPLET_IP`. **On the Droplet**, run `sudo -v` to check administrator access. If it works, open `sudo nano /etc/ssh/sshd_config.d/00-drevan.conf` and paste the following settings to disable remote root and password login. In nano, save with **Ctrl+O**, **Enter**, then exit with **Ctrl+X**.

   ```text
   PermitRootLogin no
   PubkeyAuthentication yes
   PasswordAuthentication no
   KbdInteractiveAuthentication no
   ```

   **Run on your DigitalOcean Droplet**

   ```sh
   sudo sshd -t
   sudo sshd -T | grep -E 'permitrootlogin|pubkeyauthentication|passwordauthentication|kbdinteractiveauthentication'
   sudo systemctl reload ssh
   ```

   Check syntax and effective settings before reloading SSH. Expect root, password and keyboard-interactive login to be disabled and public-key login enabled. Open a fresh operator connection and run `sudo -v` again before closing the root terminal. If login fails, use your open session or the recovery console to repair the settings. [Ubuntu SSH guide](https://ubuntu.com/server/docs/how-to/security/openssh/)

3. **Run on the Droplet as operator.** Update Ubuntu and install the tools needed to build, run and inspect Drevan.

   ```sh
   sudo apt update
   sudo apt upgrade
   sudo apt install git sqlite3 curl ca-certificates openssl gnupg nano build-essential python3 xz-utils
   git --version
   sqlite3 --version
   uname -m
   ```

   **Expected:** Git and SQLite versions, and `x86_64`. Read package prompts; reboot if `/var/run/reboot-required` exists, then reconnect. If downloads fail, check DNS with `getent hosts archive.ubuntu.com`.

4. **Run on the Droplet.** Install the same Node version that the selected commit pins in `.nvmrc`. Both the operator and the app will use this installation. Replace `26.13.1` if the release uses a different version.

   ```sh
   NODE_VERSION=26.13.1
   NODE_ARCHIVE="node-v${NODE_VERSION}-linux-x64"
   DOWNLOAD_DIR=$(mktemp -d) &&
   cd "$DOWNLOAD_DIR" &&
   curl -fLO "https://nodejs.org/dist/v${NODE_VERSION}/${NODE_ARCHIVE}.tar.xz" &&
   curl -fLO "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt" &&
   curl -fLO "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt.sig"
   ```

   Follow the [Node release verification instructions](https://github.com/nodejs/node#verifying-binaries) to import the verified release keys. The signature check uses those keys to authenticate the checksum list. The checksum check confirms that the downloaded archive matches the list. Use this block on a fresh Droplet where `/opt/drevan-node` is still unused.

   ```sh
   gpg --verify SHASUMS256.txt.sig SHASUMS256.txt &&
   sha256sum --check --ignore-missing SHASUMS256.txt &&
   sudo tar -xJf "${NODE_ARCHIVE}.tar.xz" -C /opt &&
   sudo ln -sT "/opt/$NODE_ARCHIVE" /opt/drevan-node &&
   export PATH="/opt/drevan-node/bin:$PATH"
   ```

   Expect a good signature from the verified Node release key and `OK` next to the archive. If either check fails, inspect the signing key or download before retrying. Once both pass and the link exists, enable Yarn through Corepack using the version in the [CI workflow](../../.github/workflows/ci.yml).

   ```sh
   node --version
   sudo env PATH="/opt/drevan-node/bin:/usr/bin:/bin" npm install --global corepack@0.36.0 &&
   sudo env PATH="/opt/drevan-node/bin:/usr/bin:/bin" corepack enable --install-directory /opt/drevan-node/bin yarn
   ```

   The Corepack installation above provides the Yarn version selector for this Node installation. Add `export PATH="/opt/drevan-node/bin:$PATH"` to `~/.profile` using nano. After reconnecting, expect `command -v node` to point into `/opt/drevan-node/bin`. [Node Corepack documentation](https://nodejs.org/download/release/v25.8.0/docs/api/corepack.html)

**Verification checklist**

- [ ] A new operator login works with the Mac key and can use `sudo`. SSH's effective config disallows remote root and password authentication.
- [ ] Updated Ubuntu packages and tools are present, and the pinned Node version is available from `/opt/drevan-node/bin`.
- [ ] The DigitalOcean firewall still allows only the approved public SSH source.

## Performing your first deployment

Complete the setup checks above first. You will now install a release (one specific Git commit), connect it to persistent storage and start the app. These commands are for a fresh Droplet, not an existing installation.

### 1. Reconnect and establish the directories

**Run on your Mac**

```sh
ssh -i ~/.ssh/drevan_alpha operator@DROPLET_IP
```

**Run on your DigitalOcean Droplet**

```sh
hostname
whoami
export PATH="/opt/drevan-node/bin:$PATH"
node --version
git --version
sqlite3 --version
sudo useradd --system --no-create-home --shell /usr/sbin/nologin drevan
sudo install -d -m 0755 -o operator -g operator /srv/drevan /srv/drevan/releases
sudo install -d -m 0750 -o drevan -g drevan /srv/drevan/shared
sudo install -d -m 0700 -o operator -g operator /srv/drevan/backups
sudo install -d -m 0700 /etc/drevan
ls -ld /srv/drevan /srv/drevan/*
getent passwd drevan
```

**Expected:** the pinned Node version, the `operator` user, and the listed directories. The `drevan` service user can write to `shared/` but does not have a login shell. If it already exists, verify its identity and permissions instead of recreating it. See [the directory layout](#where-drevan-stores-files).

### 2. Fetch the exact release from GitHub

**Run on your DigitalOcean Droplet**

Drevan is currently a public repository. The Droplet can download it without a GitHub credential. If it becomes private, use the [private repository instructions](#optional-private-repository-access) instead.

Set the repository URL:

```sh
REPO_URL=https://github.com/damenend/drevan.git
```

```sh
FIRST_SHA=PASTE_FIRST_COMMIT_ID
RELEASE="/srv/drevan/releases/$FIRST_SHA"
umask 022
git clone --no-checkout "$REPO_URL" /srv/drevan/repo &&
test "$(git -C /srv/drevan/repo rev-parse --verify "$FIRST_SHA^{commit}")" = "$FIRST_SHA" &&
git -C /srv/drevan/repo merge-base --is-ancestor "$FIRST_SHA" origin/main &&
git -C /srv/drevan/repo worktree add --detach "$RELEASE" "$FIRST_SHA" &&
cd "$RELEASE" &&
git rev-parse HEAD &&
cat .nvmrc
```

**Expected:** the approved full commit ID and the pinned Node version. If the ancestry check fails, confirm the full SHA is on `main`. If the clone already exists, confirm its remote and fetch `origin` before resuming at the SHA check. If the release directory already exists, confirm its Git SHA and clean status before resuming at the build step.

### 3. Install locked dependencies and build

**Run on your DigitalOcean Droplet.** The first checks compare the installed tools to the release pins. The final check confirms that the build records the approved commit.

```sh
cd "$RELEASE" &&
test "$(node --version)" = "v$(cat .nvmrc)" &&
test "yarn@$(yarn --version)" = "$(node -p 'require("./package.json").packageManager')" &&
yarn install --immutable &&
yarn build &&
node -e 'require("node:assert/strict").equal(require("./dist/build-identity.json").commit, process.argv[1])' "$FIRST_SHA" &&
ls -ld dist/app.js dist/views dist/client dist/build-identity.json public drizzle &&
cat dist/build-identity.json
```

Expect a successful build and a JSON record whose `commit` equals `FIRST_SHA`. If the block stops early, compare `node --version` and `yarn --version` to the release pins, then review the first error. For a build process reported as killed, use the [memory checks](deployment-recovery.md#find-the-failing-step). A `null` commit requires a clean checkout and a fresh build. `--immutable` keeps the lockfile fixed. Keep all of `dist/`, `public/`, and `drizzle/` with the release so compiled pages, browser scripts, static assets, and migrations stay together.

### 4. Create private settings and check shared storage

**Run on your DigitalOcean Droplet**

```sh
sudo install -m 0600 /dev/null /etc/drevan/drevan.env
openssl rand -hex 32
sudo nano /etc/drevan/drevan.env
```

The first command creates an empty settings file. Use it **only during first setup**. Copy the random output from the second command into `SESSION_SECRET` in the file below. Never commit or share that value.

```ini
NODE_ENV=production
HOST=127.0.0.1
PORT=3000
SESSION_SECRET=PASTE_RANDOM_HEX_HERE
DATABASE_URL=/srv/drevan/shared/game.sqlite
SESSION_DB_PATH=/srv/drevan/shared/sessions.sqlite
```

**Run on your DigitalOcean Droplet**

```sh
sudo stat -c '%U %a %n' /etc/drevan/drevan.env
sudo -u drevan test -w /srv/drevan/shared
sudo ls -la /srv/drevan/shared
```

**Expected:** the settings file shows `root 600`, the write check succeeds, and the shared directory is empty on first setup. The app, migrations, and seed all use `DATABASE_URL`. Production requires a nonempty secret and two distinct absolute SQLite paths. Drevan creates the session database when the service starts. If a game database already exists, follow the update and backup procedure.

### 5. Apply checked-in migrations and seed the first catalog

**Run on your DigitalOcean Droplet**, in `"$RELEASE"`.

```sh
cd "$RELEASE" &&
sudo -u drevan mkdir -p /srv/drevan/shared/.corepack &&
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:migrate &&
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:seed &&
sudo -u drevan sqlite3 -readonly /srv/drevan/shared/game.sqlite '.tables' &&
sudo -u drevan sqlite3 -readonly /srv/drevan/shared/game.sqlite "SELECT name FROM items WHERE name = 'Lesser Potion';"
```

**Expected:** successful migration output, `Database seeded!`, game tables and `Lesser Potion`. Migrations create the tables; seeding adds the initial items. Use checked-in migrations, not `db:push`. If SQLite reports read-only or Yarn cannot access its cache, check the shared directory ownership and current working directory. [Database development](database.md)

### 6. Set up and start the service

**Run on your DigitalOcean Droplet**

```sh
ln -sT "$RELEASE" /srv/drevan/current &&
sudo nano /etc/systemd/system/drevan.service
```

Paste this service definition into nano. systemd keeps Drevan running when you disconnect and starts it automatically when the Droplet boots. Save and exit nano.

```ini
[Unit]
Description=Drevan alpha
After=network.target

[Service]
Type=exec
User=drevan
Group=drevan
WorkingDirectory=/srv/drevan/current
EnvironmentFile=/etc/drevan/drevan.env
ExecStart=/opt/drevan-node/bin/node /srv/drevan/current/dist/app.js
Restart=on-failure
RestartSec=3
UMask=0077
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

**Run on your DigitalOcean Droplet**

```sh
sudo systemd-analyze verify /etc/systemd/system/drevan.service &&
sudo systemctl daemon-reload &&
sudo systemctl enable --now drevan &&
sudo systemctl status drevan --no-pager
```

Once the service is active, **run on the Droplet** to verify the actual listener and response.

```sh
sudo journalctl -u drevan -n 30 --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
sudo ss -ltnp 'sport = :3000'
sudo -u drevan ls -l /srv/drevan/shared
```

**Expected:** `active (running)`, HTTP `200`, and a Node listener on `127.0.0.1:3000` only. Check that the latest Drevan startup line in the journal shows the selected release version and full SHA. Verify that `/srv/drevan/shared/sessions.sqlite` appears when the service starts. An active systemd service may still be opening SQLite and checking the catalog. If the first request is refused immediately after startup, wait a few seconds and retry the HTTP probe. If it still fails or the build identity differs, check the journal and active release before continuing. [systemd service types](https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html#Type=) If Node listens on all interfaces, stop the service and fix the binding before proceeding.

### 7. Enroll the server and publish private HTTPS

Tailscale provides a private network and a trusted HTTPS URL for Drevan without buying a domain. **In the Tailscale admin console**, enable MagicDNS and HTTPS Certificates under **DNS**, and device approval if available. Choose neutral names because certificate hostnames are publicly logged.

Under **Access controls**, use the following policy for a dedicated Drevan tailnet. Replace both email addresses with your Tailscale login and remove the default allow-all rule. For an existing tailnet, merge these rules carefully and review existing grants and ACLs. This policy lets only the alpha player group reach the server's HTTPS port. Keep that group limited to your identity throughout solo staging. [HTTPS setup](https://tailscale.com/docs/how-to/set-up-https-certificates) · [Grants](https://tailscale.com/docs/features/access-control/grants) · [Tags](https://tailscale.com/docs/features/tags)

```json
{
  "groups": { "group:drevan-alpha": ["owner@example.com"] },
  "tagOwners": { "tag:drevan-alpha": ["owner@example.com"] },
  "grants": [
    {
      "src": ["group:drevan-alpha"],
      "dst": ["tag:drevan-alpha"],
      "ip": ["tcp:443"]
    }
  ]
}
```

**Run on the Droplet.** Install Tailscale from its [Ubuntu package repository](https://pkgs.tailscale.com/stable/), then connect the Droplet and enable Serve (the private HTTPS proxy).

```sh
cd ~
curl -fLo tailscale-noble.gpg https://pkgs.tailscale.com/stable/ubuntu/noble.noarmor.gpg
curl -fLo tailscale-noble.list https://pkgs.tailscale.com/stable/ubuntu/noble.tailscale-keyring.list
sudo install -m 0644 tailscale-noble.gpg /usr/share/keyrings/tailscale-archive-keyring.gpg
sudo install -m 0644 tailscale-noble.list /etc/apt/sources.list.d/tailscale.list
sudo apt update
sudo apt install tailscale
sudo systemctl enable --now tailscaled
sudo tailscale up --hostname=drevan-alpha --advertise-tags=tag:drevan-alpha
tailscale status
sudo tailscale serve --bg http://127.0.0.1:3000
tailscale serve status
```

Open the enrollment URL on your Mac, sign in as an authorized tag owner, and approve the Droplet if prompted. If enrolled clients cannot connect, check the tag on the Droplet and the HTTPS grant for the client identity. Review any existing rules that also grant access. [Tailscale grants](https://tailscale.com/docs/features/access-control/grants/grants-explained)

Record the full `https://…ts.net` URL from Serve. **Expected:** Serve reports that the site is available within your tailnet. Background mode persists across restarts. Keep public ports 80, 443 and 3000 closed. [Serve CLI](https://tailscale.com/docs/reference/tailscale-cli/serve) · [Firewall requirements](https://tailscale.com/docs/reference/faq/firewall-ports)

Drevan trusts forwarding information only from the directly connected loopback address. Serve's TCP proxy preserves the public Host and supplies the HTTPS scheme. Use the Serve URL for signing in and playing. Use loopback HTTP for local health checks. [Serve forwarding implementation](https://github.com/tailscale/tailscale/blob/main/ipn/ipnlocal/serve.go#L934) · [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies/)

### 8. Verify access on your Mac

Install Tailscale on your Mac, sign in to the intended tailnet, and approve the device. Open the Serve URL. **Run on your Mac** to test browser-trusted HTTPS independently of the browser UI. Substitute the hostname printed by Serve.

```sh
curl -fsS -o /dev/null -w '%{http_code}\n' https://SERVE_HOSTNAME/
```

**Expected:** HTTP `200` and the login page with no certificate warning. If it fails, check the full hostname, Tailscale connection, device approval and grant. Never enter a password through a certificate warning.

**Verification checklist**

- [ ] `current` points to the expected commit. The runtime opens shared persistent game and session storage using the confirmed Gate 1 settings.
- [ ] Drevan is enabled and running. Its local page returns HTTP 200 and the Node listener is loopback-only.
- [ ] The enrolled Mac reaches the login page over private, trusted HTTPS and public web ports remain closed.

## Accessing Drevan From Your Phone

1. **On your phone**, install Tailscale from the App Store or Google Play. Sign in to the same tailnet, allow the OS to add a VPN profile, and approve the device in the admin console if required. If the phone already uses another VPN, check whether that profile must be paused. Open the recorded Serve HTTPS URL in Safari or Chrome. Repeat on cellular to check that the connection works away from your home Wi-Fi. [Tailscale device installation](https://tailscale.com/docs/install)
2. Open **Create an account** on the login page or sign in with a dedicated alpha test account. Make a lasting game change, such as one training result or a purchase. Record the character, level or XP, gold, inventory, and relevant progress. On the Mac, sign in as the same player through the Serve URL and compare. Open `/game` in a private window and verify that unauthenticated users are sent to sign-in. In the Mac browser developer tools, check that the session cookie is marked Secure, HttpOnly, and SameSite=Lax.
3. **On a device outside the tailnet**, try opening the Serve URL. You should see a connection or DNS failure before the application responds. Repeat on your phone after disconnecting Tailscale and leaving Wi-Fi off, then reconnect. **Run on your Mac** and replace `DROPLET_IP` to check the public route. These requests should fail to connect even from the allowed SSH source.

   ```sh
   curl --connect-timeout 5 http://DROPLET_IP:3000/
   curl --connect-timeout 5 http://DROPLET_IP/
   curl --connect-timeout 5 https://DROPLET_IP/
   ```

   If any of these connect, review the listener and Cloud Firewall before continuing. If the connected phone sees a timeout or certificate error, check the VPN connection, tailnet membership, grant, and full hostname first.

4. **Run on your DigitalOcean Droplet** to restart just Drevan.

   ```sh
   sudo systemctl restart drevan
   sudo systemctl is-active drevan
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
   ```

   If the first local HTTP probe is refused just after restart, wait briefly and retry the probe as in [the service startup check](#6-set-up-and-start-the-service). Refresh the signed-in phone tab after a successful local response. Expect the session and saved player state to survive. Then **run on your DigitalOcean Droplet** `sudo systemctl reboot`. Reboot disconnects SSH briefly. Reconnect **from your Mac** as `operator`, then **run on your DigitalOcean Droplet** the following.

   ```sh
   sudo systemctl is-active drevan tailscaled
   tailscale serve status
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
   ```

   Refresh the signed-in tab again and compare the saved values. If either service fails after reboot, check enablement and use `sudo journalctl -b -u drevan -u tailscaled` for this boot. If the app works but the session is lost, check the confirmed session path and whether the secret changed. Resolve these before closing Gate 3.

**Verification checklist**

- [ ] The Mac and phone reach HTTPS, and an unenrolled device cannot reach the site. Public web ports and port 3000 are closed.
- [ ] The alpha player can log in and save progress. Authentication and secure cookies work.
- [ ] The player remains signed in with the same saved state across both a service restart and a reboot.

Gate 3 is complete when these checks pass on the selected candidate. Start your [extended solo alpha playtest](../planning/playtesting.md#extended-solo-alpha), and use the [backup guide](deployment-recovery.md) as the save grows.

After a verified manual update and compatible rollback exercise, follow the [alpha automation setup](deployment-automation.md) if the maintainer approves it.

## Reference

You do not need to read these sections before creating the Droplet. Return here when a term or command is unfamiliar.

### Where Drevan stores files

```text
/srv/drevan/
  repo/        Git history
  releases/    One built directory per commit
  current      Link to the live release
  previous     Link to the former release
  shared/      Game and session databases
  backups/     Private database snapshots

/etc/drevan/
  drevan.env   Private runtime settings and session secret
```

The operator manages releases. The app runs as the separate `drevan` user and writes to shared storage. The paths in `drevan.env` point every release to the same files under `shared/`. Keep an off-server backup so you can recover if the Droplet is lost.

### Optional private repository access

The public repository requires no fetch key. If Drevan becomes private, run the following on the Droplet as `operator`:

```sh
ssh-keygen -t ed25519 -f ~/.ssh/drevan_repo -C drevan-alpha-read
cat ~/.ssh/drevan_repo.pub
```

In GitHub, open **Settings → Deploy keys** and add the public key with write access unchecked. Verify [GitHub's SSH fingerprint](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/githubs-ssh-key-fingerprints) on first connection. If the key has a passphrase, start an agent and unlock the key in the current shell:

```sh
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/drevan_repo
```

Set the connection details in that shell before cloning or fetching:

```sh
export GIT_SSH_COMMAND="ssh -i $HOME/.ssh/drevan_repo -o IdentitiesOnly=yes"
REPO_URL=git@github.com:damenend/drevan.git
```

This read-only key gives the Droplet access to GitHub. If an existing clone changes from public HTTPS to private SSH, update and verify its origin before fetching. [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)

### Network terms

A **Droplet** is a rented virtual machine. It has its own disk, operating system, processes, and network interfaces. An **interface** is an entry and exit point for network traffic. This server has an interface for cloud networking, a loopback interface for talking to itself, and a virtual Tailscale interface once enrolled. An **IP address** identifies a destination on a network. Public addresses are routable across the internet. Private addresses are reachable only within networks that route them, such as a cloud VPC or your Tailscale network.

**IPv4** uses four numbers separated by dots, as in `203.0.113.10`. **IPv6** uses hexadecimal groups separated by colons, as in `2001:db8::10`. These are example addresses. Each protocol has its own routes and firewall coverage. A **port** selects a service at an address. This guide uses 22 for SSH, 443 for HTTPS and 3000 for Node. **Binding** chooses which local addresses and port a process listens on. Binding to `127.0.0.1:3000` allows connections from that machine. A wildcard bind such as `0.0.0.0:3000` accepts traffic on all IPv4 interfaces if the firewall allows it.

| Address                                  | What it reaches                                                                                                              |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `localhost:3000` on your Mac             | A process on your Mac, such as `yarn dev`. `localhost` resolves to loopback, usually `127.0.0.1` for IPv4 or `::1` for IPv6. |
| `127.0.0.1:3000` on the Droplet          | The deployed Node process, reachable from that Droplet and its local proxy.                                                  |
| Droplet public IPv4                      | The public interface. Initially only SSH from your approved source can enter.                                                |
| Droplet Tailscale IP such as `100.x.y.z` | A destination inside the private tailnet. Open the Serve hostname over HTTPS so the certificate matches.                     |
| Future `play.example.com`                | A name that can point to the public proxy whenever you launch a public site.                                                 |

When you enter `localhost` on your phone, it refers to the phone's own loopback interface. Each machine has its own. An **inbound** connection starts elsewhere and reaches the Droplet, such as SSH from your Mac. An **outbound** connection starts on the Droplet, such as Git fetching from GitHub. A **firewall** applies rules to traffic. The DigitalOcean firewall protects public access. Tailscale grants authorize connections within the tailnet.

A **domain registrar** registers names such as `example.com`. A **subdomain** is a name beneath one, such as `play.example.com`. **DNS** looks up information about names. An `A` record maps a name to an IPv4 address and an `AAAA` record maps it to IPv6. The application runs on the Droplet and DNS supplies an address to reach it. An SSH client can use an IP directly, and Tailscale supplies its own DNS hostname for this alpha, so a server can operate with no domain registration of your own.

**HTTP** carries requests and responses. **HTTPS** adds TLS to authenticate the server and encrypt the exchange. The browser checks that the server's certificate covers the URL's name or IP, is current, and chains to a certificate authority the browser trusts. A **reverse proxy** accepts the browser's connection and forwards the request to a local backend. Here the browser speaks HTTPS to Serve and Serve forwards to Node over Droplet loopback. A **VPN** such as Tailscale creates a private encrypted network across existing internet connections. VPN membership and policy control who can reach Serve. TLS gives the browser its own server identity and a secure origin for cookies. Drevan credentials then identify the player.

### Shell basics

- An **absolute path** begins at the filesystem root, as in `/srv/drevan`. A **relative path** begins at the current directory, as in `./data/game.sqlite`. `pwd` prints the current directory. `~` means your current user's **home directory** and changes when the user or machine changes.
- **Hidden files** start with a dot. Use `ls -la` to see them. **Ownership** names the user and group that control a file. **Permissions** decide who can read, write, and execute it. A directory also needs execute permission to be traversed. `chmod 600` lets only the owner read and write a regular file. `sudo` runs a command with the permitted elevated identity.
- A **symbolic link** is a filesystem pointer. `current` points to the active release. `readlink -e` prints the resolved path when it exists. The settings file points Drevan to its shared databases.
- An **environment variable** is a named value a process can read. `export` makes it available to child commands in this shell. Close the session and shell variables disappear. A **configuration file** saves settings for future runs. systemd reads its own environment file at startup.
- Commands write results to **standard output** and diagnostics to **standard error**. The **exit code** is a number that tells the shell whether the command succeeded. Run `echo $?` immediately afterward to see it. Zero generally means success. Check both the exit code and any expected output, such as SQLite's `ok`.
- A **background service** keeps running after you close SSH. systemd manages its startup, restarts, and logs. To edit a file with nano, open `nano PATH` or `sudo nano PATH`, edit, press **Ctrl+O** then **Enter** to save, and press **Ctrl+X** to exit.
