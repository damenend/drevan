# Deploy Drevan to DigitalOcean

This guide takes you from running Drevan on your Mac to playing a private alpha on your phone, then automates updates with GitHub Actions. No domain name is required.

## Quick start: the whole process

Work through these stages in order. Each stage links to the full instructions and has a clear stopping point.

### First deployment (one-time setup)

- [ ] [Before you begin](#before-you-begin): confirm the app is ready for deployment and your local checks pass. **Gate 1.**
- [ ] [Create a Droplet](#creating-your-first-digitalocean-droplet): rent an Ubuntu server and restrict its public firewall to your SSH connection.
- [ ] [Connect](#connecting-to-your-server-for-the-first-time) and [prepare the server](#preparing-and-securing-your-server): verify SSH, create an administrator, install tools and the pinned Node version. **Gate 2:** you can reconnect as the administrator and the firewall is restricted.
- [ ] [Deploy manually](#performing-your-first-deployment): fetch the approved commit, build it, configure private settings, initialize the database, start Drevan and enable private HTTPS.
- [ ] [Play on your phone](#accessing-drevan-from-your-phone): sign in over Tailscale, save progress, and verify that both the session and progress survive a restart and reboot. Check that outsiders cannot reach the site. **Gate 3.**

You can stop here and play on your own devices.

### Updates and automation

- [ ] [Perform a manual update](#performing-your-first-manual-update): change a line of copy, push it, build the new release, back up the database, switch releases and practice rolling back. **Gate 4.**
- [ ] [Set up GitHub Actions](#configuring-your-first-automated-deployment): configure GitHub, Tailscale and the restricted server deployment command. This requires implementing the workflow and helper; they are not supplied by this guide yet.
- [ ] [Verify automation](#verifying-your-first-automated-deployment): push another copy change, confirm the live commit matches CI and verify that failing checks block deployment. **Gate 5.**
- [ ] [Practice recovery](#troubleshooting-and-recovering-your-application) and [set up maintenance](#routine-server-maintenance): test restoring an off-server backup, establish routine checks, and verify capacity and tester access. **Gate 6:** invite external alpha testers only after this passes.

See the [roadmap](../planning/roadmap.md#alpha-deployment-gates) for the authoritative gate requirements.

### How to follow this guide

- Keep one terminal tab on your Mac and another connected to the Droplet. Each command block says where it runs.
- Replace example values such as `DROPLET_IP` and `PASTE_FIRST_COMMIT_ID` with your own values. Keep shell variables such as `"$RELEASE"` as written. They refer to values you set earlier in that terminal.
- Run commands in order. If a command fails or a verification check does not pass, stop at that step and use [troubleshooting](#troubleshooting-and-recovering-your-application). Do not start over by deleting the database.
- For definitions of unfamiliar terms, use [Understanding what you are building](#understanding-what-you-are-building), [shell basics](#shell-basics-you-will-use) and [GitHub Actions concepts](#understanding-github-actions) at the end.

The manual stages are executable walkthroughs after Gate 1. The automated stage is currently an implementation plan.

## Before You Begin

Have these ready:

- A Mac with a working Drevan checkout and GitHub access.
- A DigitalOcean account with MFA and a Tailscale account.
- An iOS or Android phone.
- An encrypted backup folder on your Mac or an encrypted external drive that you can read back.

This guide uses one Ubuntu 24.04 LTS x64 Droplet. Check the [monthly price](https://www.digitalocean.com/pricing/droplets) before creating it and confirm your [Tailscale plan](https://tailscale.com/docs/account/manage-plans/free-plans-discounts).

**Complete Gate 1 before deploying a live app.** Run the [release checks](testing.md#before-a-release) on the commit you plan to deploy. The application listens on loopback, stores sessions separately from game data, uses secure cookies behind the local HTTPS proxy, and disables Admin in production. The [pre-alpha report](../audits/2026-11-28-pre-alpha-verification.md) records the local checks. Test the actual Serve URL during the first manual deployment.

**Run on your Mac**, in your Drevan checkout.

```sh
nvm use
node --version
yarn --version
yarn check
yarn build
yarn test:a11y
git status --short
git rev-parse HEAD
```

Expect the versions pinned in `.nvmrc` and `package.json` (currently Node 26.13.1 and Yarn 4.18.1). See [local setup](getting-started.md#run-drevan-locally) if tools are missing. Confirm the checkout is clean, the checks pass and the full commit ID is on GitHub's approved branch (`main` in this guide). Record that ID.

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
   DOWNLOAD_DIR=$(mktemp -d)
   cd "$DOWNLOAD_DIR"
   curl -fLO "https://nodejs.org/dist/v${NODE_VERSION}/${NODE_ARCHIVE}.tar.xz"
   curl -fLO "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt"
   curl -fLO "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt.sig"
   ```

   Follow the [Node release verification instructions](https://github.com/nodejs/node#verifying-binaries) to import and verify the release signing keys. Run `gpg --verify SHASUMS256.txt.sig SHASUMS256.txt`. Continue only with a good signature from a trusted release key. The checksum below must also report `OK`. Stop on a mismatch. On a fresh Droplet, `/opt/drevan-node` should not exist before creating the link.

   ```sh
   sha256sum --check --ignore-missing SHASUMS256.txt
   sudo tar -xJf "${NODE_ARCHIVE}.tar.xz" -C /opt
   sudo ln -s "/opt/$NODE_ARCHIVE" /opt/drevan-node
   export PATH="/opt/drevan-node/bin:$PATH"
   node --version
   sudo env PATH="/opt/drevan-node/bin:/usr/bin:/bin" npm install --global corepack
   sudo env PATH="/opt/drevan-node/bin:/usr/bin:/bin" corepack enable --install-directory /opt/drevan-node/bin yarn
   ```

   Node 26 requires a separate [Corepack installation](https://nodejs.org/download/release/v25.8.0/docs/api/corepack.html) (included above) to select the project's Yarn version. Add `export PATH="/opt/drevan-node/bin:$PATH"` to `~/.profile` using nano. Reconnect and run `command -v node`; it should point into `/opt/drevan-node/bin`.

**Verification checklist**

- [ ] A new operator login works with the Mac key and can use `sudo`. SSH's effective config disallows remote root and password authentication.
- [ ] Updated Ubuntu packages and tools are present, and the pinned Node version is available from `/opt/drevan-node/bin`.
- [ ] The DigitalOcean firewall still allows only the approved public SSH source.

## PERFORMING YOUR FIRST DEPLOYMENT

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
git clone --no-checkout "$REPO_URL" /srv/drevan/repo
git -C /srv/drevan/repo merge-base --is-ancestor "$FIRST_SHA" origin/main
git -C /srv/drevan/repo worktree add --detach "$RELEASE" "$FIRST_SHA"
cd "$RELEASE"
git rev-parse HEAD
cat .nvmrc
```

**Expected:** the approved full commit ID and the pinned Node version. If the ancestry check fails, confirm the commit is on `main`. If a release directory already exists, inspect it before retrying. Do not delete the active release.

### 3. Install locked dependencies and build

**Run on your DigitalOcean Droplet**, in `"$RELEASE"`.

```sh
node --version
yarn --version
yarn install --immutable
yarn build
ls -ld dist/app.js dist/views dist/client dist/build-identity.json public drizzle
cat dist/build-identity.json
```

**Expected:** the pinned Node and Yarn versions, a successful build, and a build identity whose commit equals the selected SHA. If the metadata shows `commit: null`, rebuild from a clean checkout before deployment. `--immutable` prevents changes to the lockfile. `dist/views` contains the compiled page components, and `dist/client` contains the browser modules served at `/js/`. Keep the entire `dist` directory with the public assets and migration files. If installation or build fails, check the pinned tools and Yarn build log. Fix a bad lockfile or code change on your Mac, not on the server.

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
ENABLE_DEV_ADMIN=false
```

**Run on your DigitalOcean Droplet**

```sh
sudo stat -c '%U %a %n' /etc/drevan/drevan.env
sudo -u drevan test -w /srv/drevan/shared
sudo ls -la /srv/drevan/shared
```

**Expected:** the settings file shows `root 600`, the write check succeeds, and the shared directory is empty on first setup. The app, migrations, and seed all use `DATABASE_URL`. Production requires a nonempty secret and two distinct absolute SQLite paths. Drevan creates the session database when the service starts. Production disables Admin even if the development setting is enabled. If a game database already exists, follow the update and backup procedure.

### 5. Apply checked-in migrations and seed the first catalog

**Run on your DigitalOcean Droplet**, in `"$RELEASE"`.

```sh
sudo -u drevan mkdir -p /srv/drevan/shared/.corepack
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:migrate
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:seed
sudo -u drevan sqlite3 -readonly /srv/drevan/shared/game.sqlite '.tables'
sudo -u drevan sqlite3 -readonly /srv/drevan/shared/game.sqlite "SELECT name FROM items WHERE name = 'Lesser Potion';"
```

**Expected:** successful migration output, `Database seeded!`, game tables and `Lesser Potion`. Migrations create the tables; seeding adds the initial items. Use checked-in migrations, not `db:push`. If SQLite reports read-only or Yarn cannot access its cache, check the shared directory ownership and current working directory. [Database development](database.md)

### 6. Set up and start the service

**Run on your DigitalOcean Droplet**

```sh
ln -s "$RELEASE" /srv/drevan/current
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
sudo systemd-analyze verify /etc/systemd/system/drevan.service
sudo systemctl daemon-reload
sudo systemctl enable --now drevan
sudo systemctl status drevan --no-pager
sudo journalctl -u drevan -n 30 --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
sudo ss -ltnp 'sport = :3000'
sudo -u drevan ls -l /srv/drevan/shared
```

**Expected:** `active (running)`, HTTP `200`, and a Node listener on `127.0.0.1:3000` only. Check that the latest Drevan startup line in the journal shows the selected release version and full SHA. Verify that `/srv/drevan/shared/sessions.sqlite` appears when the service starts. If the page or build identity differs from expectations, check the journal and active release before continuing. If Node listens on all interfaces, stop the service and fix the binding before proceeding.

### 7. Enroll the server and publish private HTTPS

Tailscale provides a private network and a trusted HTTPS URL for Drevan without buying a domain. **In the Tailscale admin console**, enable MagicDNS and HTTPS Certificates under **DNS**, and device approval if available. Choose neutral names because certificate hostnames are publicly logged.

Under **Access controls**, use the following policy for a dedicated Drevan tailnet. Replace both email addresses with your Tailscale login and remove the default allow-all rule. For an existing tailnet, merge these rules carefully and review existing grants and ACLs. This policy lets only the alpha player group reach the server's HTTPS port. Do not add external testers yet. [HTTPS setup](https://tailscale.com/docs/how-to/set-up-https-certificates) · [Grants](https://tailscale.com/docs/features/access-control/grants) · [Tags](https://tailscale.com/docs/features/tags)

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

Open the enrollment URL on your Mac, sign in as an authorized tag owner, and approve the Droplet if prompted. Record the full `https://…ts.net` URL from Serve. **Expected:** Serve reports that the site is available within your tailnet. Background mode persists across restarts. Keep public ports 80, 443 and 3000 closed. [Serve CLI](https://tailscale.com/docs/reference/tailscale-cli/serve) · [Firewall requirements](https://tailscale.com/docs/reference/faq/firewall-ports)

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
2. Open **Create an account** on the login page or sign in with a dedicated alpha test account. Make a lasting game change, such as one training result or a purchase. Record the character, level or XP, gold, inventory, and relevant progress. On the Mac, sign in as the same player through the Serve URL and compare. Check that an ordinary account cannot open or submit changes to the Admin tool. Open `/game` in a private window and verify that unauthenticated users are sent to sign-in. In the Mac browser developer tools, check that the session cookie is marked Secure, HttpOnly, and SameSite=Lax.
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

   Refresh the signed-in phone tab. Expect the session and saved player state to survive. Then **run on your DigitalOcean Droplet** `sudo systemctl reboot`. Reboot disconnects SSH briefly. Reconnect **from your Mac** as `operator`, then **run on your DigitalOcean Droplet** the following.

   ```sh
   sudo systemctl is-active drevan tailscaled
   tailscale serve status
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
   ```

   Refresh the signed-in tab again and compare the saved values. If either service fails after reboot, check enablement and use `sudo journalctl -b -u drevan -u tailscaled` for this boot. If the app works but the session is lost, check the confirmed session path and whether the secret changed. Resolve these before closing Gate 3.

5. After Gate 6, invite testers one at a time through the Tailscale admin console and send them the private Serve URL. Add their exact Tailscale identities to `group:drevan-alpha`, approve their devices, and have them repeat the HTTPS and game login checks. They need only ordinary tailnet membership and TCP 443. When removing access, remove the identity from the group and revoke its tailnet membership or devices as appropriate. [Invite users](https://tailscale.com/docs/features/sharing/how-to/invite-any-user)

**Verification checklist**

- [ ] The Mac and phone reach HTTPS, and an unenrolled device cannot reach the site. Public web ports and port 3000 are closed.
- [ ] The alpha player can log in and save progress. Authentication, secure cookies, and Admin restrictions work.
- [ ] The player remains signed in with the same saved state across both a service restart and a reboot.

Gate 3 is complete when these checks pass. You can play privately on your own devices. Keep external invitations for after Gate 6.

## PERFORMING YOUR FIRST MANUAL UPDATE

An update changes the running code, not your saved game data. Keep the database and sessions in `shared/` and the secret in `/etc/drevan`. For the first update, use a harmless text change so you can practice without changing the database.

### 1. Make and publish a change you can recognize

**Run on your Mac**, in your checkout. Edit one line of login-page copy. Make no schema, runtime, catalog or session changes. Record the old and new text. Run `nvm use`, `yarn check`, `yarn test:a11y` and `yarn build`. Review, commit and push or merge normally. Leave Git hooks enabled. [Contributor workflow](workflow.md)

Once the code is merged, **run on your Mac** `git fetch origin` then `git log -1 --oneline origin/main` and `git rev-parse origin/main`. Confirm the commit on the approved branch includes the expected change and record the full SHA. If a merge changes the commit ID, deploy the merged commit.

### 2. Build the candidate alongside the live release

**Run on your Mac**

```sh
ssh -i ~/.ssh/drevan_alpha operator@DROPLET_IP
```

**Run on your DigitalOcean Droplet**

```sh
export PATH="/opt/drevan-node/bin:$PATH"
NEXT_SHA=PASTE_UPDATE_COMMIT_ID
NEXT_RELEASE="/srv/drevan/releases/$NEXT_SHA"
PREVIOUS_RELEASE=$(readlink -f /srv/drevan/current)
printf '%s\n' "$PREVIOUS_RELEASE"
git -C "$PREVIOUS_RELEASE" rev-parse HEAD
```

If the repository is private, load the [read-only repository key](#optional-private-repository-access) again. **Run on the Droplet:**

```sh
umask 022
git -C /srv/drevan/repo fetch origin
git -C /srv/drevan/repo merge-base --is-ancestor "$NEXT_SHA" origin/main
git -C /srv/drevan/repo worktree add --detach "$NEXT_RELEASE" "$NEXT_SHA"
cd "$NEXT_RELEASE"
cat .nvmrc
node --version
yarn --version
yarn install --immutable
yarn build
```

Compare the two commits before touching production data.

```sh
PREVIOUS_SHA=$(git -C "$PREVIOUS_RELEASE" rev-parse HEAD)
git diff --name-status "$PREVIOUS_SHA" "$NEXT_SHA"
```

**Expected:** the candidate builds and only the intended copy change appears in the diff. The service will keep using the database paths in `drevan.env`. The old release keeps running during the build. For later real updates, review migration, schema and seed changes; test them on a disposable restored snapshot. If the Node pin changes, plan a separate tested runtime upgrade.

### 3. Stop writes and make a consistent backup

Tell testers about the maintenance window. Stop Drevan so it cannot change the game or session database while you prepare the update. SQLite's `.backup` makes a consistent game snapshot. [SQLite backup command](https://www.sqlite.org/cli.html)

**Run on your DigitalOcean Droplet**

```sh
sudo systemctl stop drevan
sudo systemctl is-active drevan
BACKUP_DATE=$(date -u +%Y%m%dT%H%M%SZ)
BACKUP_DIR=$(mktemp -d "/srv/drevan/backups/${BACKUP_DATE}-XXXXXXXX")
sudo test -s /srv/drevan/shared/game.sqlite
sudo sqlite3 -readonly /srv/drevan/shared/game.sqlite ".backup '$BACKUP_DIR/game.sqlite'"
sudo chown operator:operator "$BACKUP_DIR/game.sqlite"
chmod 600 "$BACKUP_DIR/game.sqlite"
printf '%s\n' "$PREVIOUS_SHA" > "$BACKUP_DIR/release.txt"
sqlite3 -readonly "$BACKUP_DIR/game.sqlite" 'PRAGMA integrity_check;'
printf '%s\n' "$BACKUP_DIR"
```

**Expected:** `inactive` (a nonzero exit code here is normal) and SQLite `ok`. Normal updates keep the session database; recovery uses fresh sessions. Keep the session secret separately in a password manager if needed for a rebuild, and replace it after suspected compromise. If the backup fails, fix the problem before continuing. You can restart the old release if no schema changes have occurred.

**Run on your Mac**. Copy the backup folder to your encrypted backup location. Substitute the directory name printed above. Run the integrity check on this copy too. Both game files contain private player data.

```sh
scp -i ~/.ssh/drevan_alpha -r operator@DROPLET_IP:/srv/drevan/backups/BACKUP_FOLDER /path/to/encrypted/backups/
sqlite3 -readonly /path/to/encrypted/backups/BACKUP_FOLDER/game.sqlite 'PRAGMA integrity_check;'
```

### 4. Run reviewed migrations if required and activate the candidate

**Skip both commands for the copy-only exercise.** For later releases, run reviewed migrations only when needed and seed separately only for an approved catalog change. Seeding can unequip items that no longer meet level requirements. Keep Drevan stopped. **Run on the Droplet:**

```sh
cd "$NEXT_RELEASE"
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:migrate
```

```sh
sudo -u drevan env PATH="/opt/drevan-node/bin:/usr/bin:/bin" COREPACK_HOME=/srv/drevan/shared/.corepack DATABASE_URL=/srv/drevan/shared/game.sqlite yarn db:seed
```

If a migration fails, keep Drevan stopped. Inspect the migration output and database state before restarting any potentially incompatible release. See [recovery](#decide-whether-to-switch-code-or-restore-data).

**Run on your DigitalOcean Droplet**

```sh
cd /srv/drevan
ln -s "$PREVIOUS_RELEASE" previous.next
mv -Tf previous.next previous
ln -s "$NEXT_RELEASE" current.next
mv -Tf current.next current
sudo systemctl restart drevan
sudo systemctl status drevan --no-pager
sudo journalctl -u drevan -n 30 --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
readlink -f current
readlink -f previous
```

**Expected:** HTTP 200, `current` pointing to the candidate and `previous` to the old release. Confirm that the startup log shows the candidate SHA. The temporary links and rename switch the active release without a partially written link. If a temporary link already exists, inspect it before retrying.

### 5. Verify player state and rehearse a release rollback

Open the Serve URL on the Mac. Confirm the new copy in a signed-out window. In your original logged-in window, confirm the same account, progression, inventory, equipment, gold, and saved activity from before the update. Your existing session should still work.

For this schema-compatible copy-only exercise, **run on your DigitalOcean Droplet** to return to the previous release.

```sh
cd /srv/drevan
ln -s "$PREVIOUS_RELEASE" current.next
mv -Tf current.next current
sudo systemctl restart drevan
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
readlink -f current
```

Confirm the old text and unchanged game data over HTTPS. Then repeat the link switch with `"$NEXT_RELEASE"`, restart, and verify the new text again. Record the current and previous SHAs and the backup path.

**Important:** this rollback works because both releases have compatible database and session schemas. Switching code does not undo a migration. Use [recovery](#decide-whether-to-switch-code-or-restore-data) if the schemas are incompatible.

**Verification checklist**

- [ ] The verified new commit is active, the expected change appears through Serve, and the previous commit is identified.
- [ ] The snapshot passes the integrity check on the Droplet and off-server. Existing gameplay data and sessions survived.
- [ ] The previous release worked against the same database during the rollback rehearsal, and the intended release is running again.

## Configuring Your First Automated Deployment

Start only after Gate 4. This is a setup plan for the Gate 5 implementation, not a ready-to-run workflow. The workflow file, server-side deploy helper and credentials still need to be implemented and tested. Do not create an unrestricted deployment login as a shortcut.

### What you are setting up

GitHub Actions is GitHub's way of running commands for you. The [CI workflow](../../.github/workflows/ci.yml) checks pull requests and pushes to main. The future deployment workflow would run the steps you just practiced manually. A GitHub environment is a named deployment target (here, `alpha`). A secret is a protected value a workflow can use, such as its SSH private key.

The flow is: push to `main` → CI passes → deploy job connects through Tailscale → server prepares and switches the exact validated release → health check passes.

### Setup checklist

1. **On GitHub**, open the repository settings. Protect `main` and set up an `alpha` environment under **Settings → Environments**. Restrict deployments to `main` where supported. Store the dedicated deployment SSH private key as an environment secret once it exists; never paste it into a workflow file. The public key belongs on the Droplet. See [GitHub environment controls](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments) for availability and [deployment controls](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments).
2. **In Tailscale**, configure a separate CI identity (`tag:drevan-ci`) that can reach only SSH (TCP 22) on the Droplet. Use short-lived GitHub workload identity rather than a reusable Tailscale key. The player group keeps access only to HTTPS (TCP 443). [Tailscale GitHub Action](https://tailscale.com/docs/integrations/github/github-action)
3. **On the Droplet**, implement a restricted deployment login and helper command. The runner must be able to ask for a specific release, not open an unrestricted shell or run arbitrary commands.
4. **In the repository**, add the deployment workflow after the manual gates and maintainer approval. Base deployment on the successful CI result for the exact `main` commit. The deployment workflow uses the `alpha` environment and calls the server helper through SSH.
5. **On GitHub and the Droplet**, verify the connection and restrictions before running a deployment. Then follow [the first automated deployment exercise](#verifying-your-first-automated-deployment).

### Implementation requirements

Use these details when writing or reviewing the workflow and server helper. They are requirements for the future implementation, not extra manual setup steps.

- **GitHub:** use a single deploy concurrency group with `cancel-in-progress` disabled; pin third-party actions to full commit SHAs; give jobs minimal token permissions. PRs and failed CI jobs cannot obtain deployment credentials. [Actions security](https://docs.github.com/en/actions/reference/security/secure-use)
- **Tailscale:** restrict tag ownership, workload identity federation's repository/environment or branch subject, and Auth Keys write scope to the CI tag. Give only the deploy job `id-token: write`. Verify the ephemeral runner cannot reach HTTPS and players cannot reach deployment SSH. Keep public SSH restricted to the operator.
- **Server access:** use native OpenSSH with a dedicated key and forced command; disable forwarding, interactive shell and PTY. Pin the verified Droplet host key. Keep the launcher root-owned outside the checkout. Give it only reviewed service operations, not generic sudo. For a private repo, use a separate read-only fetch credential.
- **Release safety:** accept exactly one full SHA as data, never shell text. Fetch and require it to match the protected branch tip; report a superseded candidate rather than deploying a newer unvalidated commit. Use a server-side lock shared with manual maintenance. Build before stopping the service, then back up, verify, switch, restart and check the active SHA and health with bounded retries. Initially refuse migration or seed changes; extend this only with reviewed migration and recovery rules. Hold for operator diagnosis after partial migrations or unknown schema state.
- **Workflow output:** CI checks out the triggering SHA, installs locked dependencies, validates and builds; the deploy job passes that same SHA. Log timestamps, previous/active SHA, backup identifier and health status, never keys, cookies or database contents. Any failure exits nonzero, including a failed health check followed by successful rollback. Keep an enrolled-device browser smoke test.

**Verification checklist**

- [ ] The workflow stages, exact SHA handoff, branch restrictions, and deploy secret scope have been reviewed.
- [ ] The runner can reach only the intended server SSH port via its tag. A player device allowed over the tailnet cannot open deployment SSH.
- [ ] The server accepts only the restricted deploy operation and serializes it with manual updates. Host key verification stays enabled.

## Verifying Your First Automated Deployment

1. **On your Mac**, prepare and validate a second visible copy-only change as in the manual exercise. Record the SHA after it lands on `main` and compare the signed-in player's XP, equipment, gold, and inventory against your baseline.
2. **On GitHub**, open the workflow run for that SHA. Confirm CI succeeded before deployment. Inspect the logged backup identifier, previous and active SHAs, restart and local health result. A green CI job alone says nothing about which release is live. [View workflow run history](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-workflow-run-history)
3. **Run on your DigitalOcean Droplet** to cross-check what Actions reported.

   ```sh
   git -C /srv/drevan/current rev-parse HEAD
   readlink -f /srv/drevan/previous
   sudo systemctl is-active drevan
   curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
   ```

   Expect the merged SHA, the previous release path, `active`, and HTTP 200. **On your Mac or phone**, open Serve and confirm the new copy, existing session, and persistent game state.

4. **On GitHub**, open a test pull request with a harmless failing check on a separate branch and verify the deploy job never runs. Revert that test change or close the branch without merging it. In a disposable environment, also rehearse a bad candidate or failed health probe and verify the workflow reports failure and leaves the operator a clear recovery path. Use the logs, the live SHA, and the Troubleshooting milestone if the production candidate fails.

**Verification checklist**

- [ ] A validated push deploys the same SHA automatically and the expected game page works from an enrolled device.
- [ ] The server recorded the backup, the prior release, and the health check. Player data is still present.
- [ ] Unvalidated code cannot deploy, and a failed release reports failure.

## Troubleshooting and Recovering Your Application

Start with the first failing step, not a fresh installation. Work through the checks in this order: SSH → service → local HTTP → Tailscale HTTPS → login and saved data. Record the first failure and its error. If SSH is unavailable, start in the DigitalOcean control panel instead of running server commands.

**Run on your DigitalOcean Droplet**

```sh
sudo systemctl status drevan tailscaled --no-pager
sudo journalctl -u drevan -n 60 --no-pager
sudo journalctl -u tailscaled -n 60 --no-pager
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/
sudo ss -ltnp 'sport = :3000'
readlink -f /srv/drevan/current /srv/drevan/previous
df -h /srv/drevan
```

| Symptom                            | First check                                                                                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public SSH times out               | Verify Droplet status, IP, your current public source, and Cloud Firewall. Use DigitalOcean recovery access if necessary.                                        |
| Service exits immediately          | Read the first error in the journal. Check the current link, Node binary, secret configuration, and DB ownership.                                                |
| Page opens locally and Serve fails | Check `tailscale status`, `tailscale serve status`, device approval, the grant, and the full hostname. A certificate warning requires a certificate or name fix. |
| New account or login fails         | Confirm the correct shared database and starter catalog, session file write permissions, and secure cookie handling through Serve.                               |
| Disk is full or SQLite is busy     | Pause deployment, inspect available space and identify other writers. Free reviewed expendable files and preserve the active release and database files.         |
| Migration stops with an error      | Keep the app stopped. Save the migration output and snapshot of the resulting state before deciding if it is safe to resume or roll back.                        |

### Decide whether to switch code or restore data

Use the manual link-switch rollback when the old code supports the database and session schema now on disk. Use a restored backup with the release SHA saved alongside it when data is corrupted, the VM was lost, or the schema cannot safely run with either available release. Restoring an older snapshot discards later writes. Before an actual production restore, obtain the maintainer's approval for the recovery point, stop Drevan and any other writers, preserve copies of the current game database and associated SQLite sidecars, and record the incident.

On a new Droplet, rebuild the OS setup, check out the backup's release, and stage the restored game file under `shared/` with owner `drevan` and mode `0600`. For an in-place recovery after approval, move the existing database and its `-wal`, `-shm`, and `-journal` files if present out of the live directory as a set before placing the recovered database there. A stale sidecar must never accompany the restored game file. Use a fresh session store and plan for players to sign in again. Confirm the secret and proxy configuration, activate the matching release, and repeat the service, HTTPS, and player checks. Only apply later migrations after the matching release works and a new snapshot exists.

### Rehearse with an off-server copy

Use a backup from the manual update and its `release.txt`. This drill creates a separate game database and separate sessions. It leaves the production service running and exposes the rehearsal on Droplet loopback only.

1. **Run on your Mac** to transfer the verified copy back into the operator home directory. Replace the encrypted backup path, folder name, and IP.

   ```sh
   scp -i ~/.ssh/drevan_alpha /path/to/encrypted/backups/BACKUP_FOLDER/game.sqlite operator@DROPLET_IP:~/drevan-recovery.sqlite
   ```

2. **Run on your DigitalOcean Droplet**. Substitute the SHA recorded next to the backup. Confirm the matching built release exists and its Git SHA matches. If needed, prepare that commit using the same worktree and build procedure without changing `current`.

   ```sh
   BACKUP_RELEASE=/srv/drevan/releases/PASTE_BACKUP_RELEASE_SHA
   git -C "$BACKUP_RELEASE" rev-parse HEAD
   chmod 600 ~/drevan-recovery.sqlite
   DRILL_DIR=$(sudo -u drevan mktemp -d /srv/drevan/shared/recovery.XXXXXXXX)
   sudo -u drevan mkdir "$DRILL_DIR/data"
   sudo install -m 0600 -o drevan -g drevan ~/drevan-recovery.sqlite "$DRILL_DIR/data/game.sqlite"
   sudo -u drevan sqlite3 -readonly "$DRILL_DIR/data/game.sqlite" 'PRAGMA integrity_check;'
   sudo -u drevan sqlite3 -readonly "$DRILL_DIR/data/game.sqlite" 'PRAGMA foreign_key_check;'
   sudo -u drevan sqlite3 -readonly "$DRILL_DIR/data/game.sqlite" 'SELECT count(*) FROM users;'
   ```

   Expect `ok`, no foreign key violations, and the expected account count at the snapshot. If the backup is unusable, try the last known-good backup, then diagnose and verify the backup process again.

3. **Run on your DigitalOcean Droplet** to start the matching build on a spare loopback port. Set the production variables for this isolated directory. Generate an ephemeral secret and keep the service's production secret and session file out of the drill.

   ```sh
   sudo -u drevan env HOST=127.0.0.1 PORT=3001 NODE_ENV=production SESSION_SECRET="$(openssl rand -hex 32)" DATABASE_URL="$DRILL_DIR/data/game.sqlite" SESSION_DB_PATH="$DRILL_DIR/data/sessions.sqlite" /bin/sh -c 'cd "$1" && exec /opt/drevan-node/bin/node "$2/dist/app.js"' sh "$DRILL_DIR" "$BACKUP_RELEASE"
   ```

   The small shell command enters the private working directory as the service account and starts Node there. The app reads the rehearsal game and session paths from the environment and loads templates from the original release. In a second **Droplet** shell, check `sudo ss -ltnp 'sport = :3001'` for the loopback bind and run `curl -fsS http://127.0.0.1:3001/ -o /dev/null`. Confirm the snapshot's expected character values in SQLite using the schema for the backup release. If you also want to rehearse sign-in, use a separate verified private HTTPS origin for the drill. Stop the foreground process with **Ctrl+C** and securely dispose of the drill copy and transferred snapshot under your backup retention policy.

**Verification checklist**

- [ ] You can identify which hop failed using host, app, and tailnet checks.
- [ ] A copy brought back from off-server passes integrity checks and the matching code starts against it in isolation. The expected game data is present.
- [ ] The compatible rollback exercise passed, and you recorded when switching code would require a restore instead.

## Routine Server Maintenance

Once the alpha works, use this schedule as a maintenance reference rather than a deployment prerequisite.

| When                             | What to do                                                                                                                                                                                                                                                                                                                              |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Before each update               | Check available disk space, validate the release, take and verify the off-server snapshot, and keep the previous compatible release.                                                                                                                                                                                                    |
| Daily while people play          | Check `systemctl is-active drevan tailscaled`, run the loopback and enrolled-device HTTPS checks, review recent journal errors, and confirm the latest backup timestamp. Pick a backup cadence based on how much game progress testers could accept losing. For active daily play, start with daily snapshots and copy them off-server. |
| Weekly                           | Review CPU, RAM, disk, and burst-test results. Check Tailscale device and tester membership, service and OS updates, and the HTTPS certificate's expiry from an enrolled browser. Check the deploy job history and rotate credentials when access changes.                                                                              |
| Monthly and after backup changes | Restore an off-server copy in isolation, record how long recovery took and what data the snapshot contains, and review backup and release retention. Keep the current and a verified previous release and multiple known-good backups.                                                                                                  |

For a routine game-only snapshot you can use SQLite's `.backup` while the service runs. Reuse the manual backup commands without the service stop, use a new output path, and record the active SHA. Avoid running a routine backup during deployment or migration. If SQLite reports a lock or the backup fails its integrity check, retry when no maintenance is underway. Test that you would notice missed backups, low disk space, a near-expiry certificate, or downtime. Start with an operator-owned check and alert path. Any later end-to-end automated monitor needs its own tailnet access.

**Run on your DigitalOcean Droplet** to review routine OS updates and resource usage.

```sh
sudo apt update
apt list --upgradable
df -h /srv/drevan
free -h
sudo journalctl -u drevan --since today -p warning
```

Use `sudo apt upgrade` during a maintenance window and check `/var/run/reboot-required`. After a reboot, repeat the service and phone checks. Update Node through the project pin and a tested release, since a runtime change can require rebuilding native dependencies. Before inviting testers, perform a small, realistic burst of signups and training with disposable accounts and record response times, failures, and disk or memory pressure.

**Verification checklist**

- [ ] Backup cadence, retention, checks, and an alert path are in use, and the off-server restore drill passed.
- [ ] A rehearsal verified failure diagnosis and release recovery. The app recovers after routine SSH reconnects and service or server restarts.
- [ ] Capacity checks are recorded, and you can enroll and remove testers without giving them administrative or deployment access.

Gate 6 is complete when these checks pass. You can now invite the small external alpha using private HTTPS and operate it with verified recovery procedures.

## Reference: concepts and optional setup

You do not need to read these sections before creating the Droplet. Return here when a term or command is unfamiliar.

## Where Drevan stores files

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

## Optional: private repository access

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

The fetch key is not the key GitHub Actions will use to connect to the Droplet. If an existing clone changes from public HTTPS to private SSH, update and verify its origin before fetching. [GitHub deploy keys](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)

## Understanding What You Are Building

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

## Shell basics you will use

- An **absolute path** begins at the filesystem root, as in `/srv/drevan`. A **relative path** begins at the current directory, as in `./data/game.sqlite`. `pwd` prints the current directory. `~` means your current user's **home directory** and changes when the user or machine changes.
- **Hidden files** start with a dot. Use `ls -la` to see them. **Ownership** names the user and group that control a file. **Permissions** decide who can read, write, and execute it. A directory also needs execute permission to be traversed. `chmod 600` lets only the owner read and write a regular file. `sudo` runs a command with the permitted elevated identity.
- A **symbolic link** is a filesystem pointer. `current` points to a release, and each release's `data` points to shared storage. `readlink -f` prints the resolved path.
- An **environment variable** is a named value a process can read. `export` makes it available to child commands in this shell. Close the session and shell variables disappear. A **configuration file** saves settings for future runs. systemd reads its own environment file at startup.
- Commands write results to **standard output** and diagnostics to **standard error**. The **exit code** is a number that tells the shell whether the command succeeded. Run `echo $?` immediately afterward to see it. Zero generally means success. Check both the exit code and any expected output, such as SQLite's `ok`.
- A **background service** keeps running after you close SSH. systemd manages its startup, restarts, and logs. To edit a file with nano, open `nano PATH` or `sudo nano PATH`, edit, press **Ctrl+O** then **Enter** to save, and press **Ctrl+X** to exit.

## Understanding GitHub Actions

Continuous integration (CI) checks a commit in a clean environment. Continuous deployment (CD) takes an approved, validated commit through the release steps you just performed. A **workflow** is a process definition stored in the repository under `.github/workflows/`. A **job** is a group of actions and commands run on a **runner**, a machine provided by GitHub in this plan. Step logs and exit codes tell GitHub where a run failed. [GitHub Actions concepts](https://docs.github.com/en/actions/concepts/workflows-and-actions/workflows)

| Manual operation           | Automated equivalent                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| Select the intended commit | Checkout the triggering SHA and carry that SHA into deployment                            |
| Install dependencies       | Set up Node from `.nvmrc`, enable Corepack, run `yarn install --immutable`                |
| Validate the application   | CI job runs `yarn check` and the applicable browser checks                                |
| Build assets               | CI runs `yarn build`; the Droplet builds the same SHA with its pinned tools               |
| Connect to the Droplet     | Hosted runner joins the tailnet with its own identity and authenticates over SSH          |
| Back up the database       | Server deploy command stops writes and verifies a SQLite snapshot                         |
| Apply migrations           | Server deploy command applies reviewed migrations and seeds approved catalog changes      |
| Activate a release         | Server deploy command switches the `current` link                                         |
| Restart Drevan             | Restricted systemd operation for `drevan.service`                                         |
| Verify application health  | Local HTTP probe, running service and expected active SHA checks, then browser smoke test |

A successful CI build verifies the commit in a clean environment. The Droplet prepares its own release so native SQLite and password hashing modules match its OS, architecture, and Node installation. The deploy job sends the exact CI-validated commit, so another push cannot silently change which version goes live.

## Optional: Connecting a Domain Name Later

Skip this section for the private alpha. Tailscale already provides a trusted HTTPS hostname. When you plan a public launch, use the steps below. Accounts and characters stay in the same database, but players sign in again at the new hostname.

1. Register the chosen domain with a registrar. In the authoritative DNS panel, create an `A` record for the desired subdomain, such as `play.example.com`, pointing to the Droplet public IPv4. Add an `AAAA` record only if you configured publicly routed IPv6 and tested its firewall and listener. DNS only directs browsers to the server. **Run on your Mac** `dig +short play.example.com A` and, if using IPv6, `dig +short play.example.com AAAA` to confirm the answers match.
2. **On your DigitalOcean Droplet**, install Caddy using the official Debian/Ubuntu package instructions. Secure public registration or decide to allow it before exposing the app. With public web ports still closed, use `sudo nano /etc/caddy/Caddyfile` and enter the real hostname in place of the sample. Verify that Caddy preserves the public Host and supplies the HTTPS scheme to the adjacent loopback listener. [Caddy installation](https://caddyserver.com/docs/install) · [Caddy reverse proxy](https://caddyserver.com/docs/quick-starts/reverse-proxy)

   ```caddyfile
   play.example.com {
       reverse_proxy 127.0.0.1:3000
   }
   ```

3. **Run on your DigitalOcean Droplet** to validate and apply the configuration.

   ```sh
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl enable --now caddy
   sudo systemctl reload caddy
   sudo journalctl -u caddy -n 50 --no-pager
   ```

   **In DigitalOcean**, allow public TCP 80 and 443 to the proxy for challenges, redirects, and HTTPS. Keep 3000 closed and leave SSH restrictions in place. Caddy automatically provisions and renews a certificate for the DNS name when its validation can reach the server. If HTTPS fails, check the DNS answers, firewall, proxy listeners, and Caddy's journal. If Tailscale Serve is still running, verify both endpoints separately. [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)

4. **Run on your Mac** with Tailscale disconnected to test the actual public route.

   ```sh
   curl -I http://play.example.com/
   curl -fsS -o /dev/null -w '%{http_code}\n' https://play.example.com/
   ```

   Expect an HTTP redirect to the HTTPS URL and HTTP 200 over HTTPS. Test the public HTTPS page on desktop and phone, then sign in with your existing account and compare saved progress. Verify the secure cookie and the intended registration policy. Confirm GitHub Actions still deploys through its independent connection. Once the new endpoint is established, retire private Serve access if you no longer need it. A public uptime monitor can now check the public HTTPS address.

**Verification checklist**

- [ ] Public DNS resolves to the intended address and Caddy serves browser-trusted HTTPS. Public HTTP redirects before credentials are submitted.
- [ ] Node stays on loopback. Existing accounts work through public HTTPS and the deploy channel still works.
- [ ] Proxy and certificate monitoring are in place and the alpha URL transition is recorded.
