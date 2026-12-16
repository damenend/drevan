# Drevan launch architecture

Start with one DigitalOcean Droplet for the maintainer's solo staging sessions on their own devices. Keep the Tailscale access group limited to the maintainer. External alpha testing has no scheduled start. Use Tailscale Serve for private, browser-trusted HTTPS under a Tailscale-provided `.ts.net` hostname. Defer domain selection, branding, registration, and public DNS until a public launch is planned. Follow the [deployment guide](../development/deployment.md) in order and record the evidence required by the [alpha gates](roadmap.md#alpha-deployment-gates).

```mermaid
flowchart LR
    Player["Enrolled Mac or phone"]
    Operator["Developer Mac"]
    Runner["GitHub Actions runner after manual verification"]
    Copy["Encrypted off-server backups"]
    subgraph VM["One Ubuntu Droplet"]
        Serve["Tailscale Serve"]
        SSH["OpenSSH"]
        Systemd["systemd"]
        App["One Express process on 127.0.0.1:3000"]
        GameDB[("Persistent SQLite game data")]
        Sessions[("Persistent sessions")]
        Backup["SQLite snapshots"]
        Serve -->|"Loopback HTTP"| App
        SSH --> Systemd
        Systemd --> App
        App --> GameDB
        App --> Sessions
        GameDB --> Backup
    end
    Player -->|"Tailnet HTTPS on 443"| Serve
    Operator -->|"Key-based SSH from allowed public IP"| SSH
    Runner -.->|"Planned separate tailnet identity and SSH key on 22"| SSH
    Backup --> Copy
```

## Alpha access options

All options share the Droplet cost. Start with Ubuntu 24.04 LTS on a shared-CPU Basic plan with about 2 GiB RAM and check the available plan and monthly price in the chosen region. Measure a burst of signups and training before inviting external testers. Managed backups and monitoring services are optional purchases. The walkthrough uses SQLite snapshots and an encrypted off-server copy. Standard hosted GitHub Actions runners are free for public repositories. Private repositories draw against the account’s included usage and can incur charges above it. [DigitalOcean Droplet pricing](https://www.digitalocean.com/pricing/droplets) · [GitHub Actions billing](https://docs.github.com/en/actions/concepts/billing-and-usage)

### Direct public IP over HTTP

- **Setup and certificates.** A public IPv4 or IPv6 and a reverse proxy on port 80 suffice. Setup is simple and requires no certificate or domain. Keep Node on loopback.
- **Security and mobile.** Ordinary phone browsers can reach a compatible public address, but traffic is readable and alterable in transit. An unlisted URL grants no privacy. Use public HTTP only for a future CA challenge or a redirect, with no login, credentials, or authenticated session cookies sent over it.
- **Cost, CI, and fit.** No additional service fee for HTTP. GitHub Actions can deploy over independent SSH. A publicly reachable HTTP-only game is unsuitable even for personal remote login. Replace this endpoint with private HTTPS, IP HTTPS, or domain HTTPS before authenticating.

### Public IP with browser-trusted HTTPS

- **Setup and certificates.** Use a stable public IP, Nginx, and a compatible ACME client such as Certbot 5.4 or later with webroot validation. Let’s Encrypt requires its `shortlived` profile for IP certificates, currently valid for 160 hours. Allow inbound port 80 for the ACME HTTP challenge and serve the app only over 443. Configure Nginx to load the IP certificate and key, schedule automatic renewal, reload Nginx via a successful-renewal hook, and monitor expiry. The documented Certbot webroot procedure obtains the certificate and leaves installation to the operator. Caddy's documented default for IPs uses its local CA, so the conventional domain Caddyfile is insufficient for public browser trust at an IP. [Let’s Encrypt IP certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability.html) · [Certbot IP setup](https://letsencrypt.org/2026/03/11/shorter-certs-certbot) · [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)
- **Security and mobile.** Browsers can validate `https://IP` when the IP matches the certificate and the phone can route to that address. An IPv6 literal uses brackets in a URL. TLS protects transport. A separate login or access gate must control who can reach an invited alpha because the proxy is reachable by the public.
- **Cost, CI, and fit.** Let’s Encrypt certificates and the proxy software are free. Check any cost of retaining a stable address. SSH deploys work independently of the web endpoint. Suitable when testers cannot enroll devices and you can operate the access gate and short renewal cycle. To go public under a name, add DNS and issue a certificate for the new hostname. Expect a fresh browser login on the new host.

### Tailscale Serve over a private network — recommended

- **Setup and certificates.** Install Tailscale on the Droplet and each tester device, enable MagicDNS and HTTPS certificates, and grant testers access to the Droplet on TCP 443. Serve terminates HTTPS and proxies to loopback. It provisions and renews the public certificate for the assigned hostname. Certificate transparency lists that hostname publicly, so choose neutral machine and tailnet names. Network policy controls reachability even when someone knows the URL. [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) · [Tailscale HTTPS](https://tailscale.com/docs/how-to/set-up-https-certificates)
- **Security and mobile.** Approve devices, restrict the alpha grant to the intended tester identities, and require Drevan login on top of network access. Testers use the Tailscale app on iOS or Android and their regular browser. A connected VPN is an extra step, and an existing VPN profile may conflict. Removing an invitation alone does not evict an existing member. Remove the grant or member and revoke lost devices. [Device installation](https://tailscale.com/docs/install) · [Grants](https://tailscale.com/docs/features/access-control/grants) · [User invitations](https://tailscale.com/docs/features/sharing/how-to/invite-any-user)
- **Cost, CI, and fit.** Tailscale Personal currently permits six free users in a tailnet for eligible personal use. Confirm plan eligibility and capacity before expanding. The developer administers via key-based SSH restricted to an approved public source. A later hosted GitHub Actions runner can join with its own ephemeral tag and reach SSH on 22 alone. It uses a separate deployment key and can check app health through the server-side deploy command. Players only reach 443. This fits personal and small invited testing with no paid proxy, certificate, or registrar required. Later, add public DNS and a proxy against the same app and data. Remove private play access when you are ready to retire it. [Tailscale free plans](https://tailscale.com/docs/account/manage-plans/free-plans-discounts) · [Tailscale GitHub Action](https://tailscale.com/docs/integrations/github/github-action)

### Conventional domain-based HTTPS — future configuration

- **Setup and certificates.** Register a domain, publish DNS address records, and run Caddy with the chosen hostname and public ports 80 and 443. It can provision and renew a publicly trusted certificate automatically when public DNS and ACME validation reach the proxy. See the [public HTTPS cutover plan](#public-https-cutover-plan). [Caddy automatic HTTPS](https://caddyserver.com/docs/automatic-https)
- **Security and mobile.** Works in ordinary desktop and phone browsers without VPN enrollment. A public proxy invites internet traffic, so decide whether registration is public or protected by a separate access gate. TLS secures the connection and verifies the hostname.
- **Cost, CI, and fit.** Budget for recurring registrar fees. Caddy and public ACME certificates require no paid subscription. Keep deployment SSH independent of the web hostname. This is the natural public configuration, with little benefit for a handful of enrolled testers. Keep the same releases and database and have users sign in again at the new origin.

## Application readiness and operations

- **Listener and cookies.** Production binds explicitly to loopback. Express trusts only the adjacent loopback proxy. A separate SQLite file saves sessions across restarts, and the cookie uses Secure, HttpOnly, and SameSite=Lax. Use the first manual deployment to verify the installed Serve release supplies the expected forwarding headers and secure sign-in works. [Application wiring](../../src/app.ts) · [Pre-alpha verification](../audits/2026-11-28-pre-alpha-verification.md#gate-1-evidence)
- **Authorization.** Signed-in gameplay routes apply the same session and request checks in local and production builds. Character state changes through gameplay actions. [Application architecture](../development/architecture.md#requests-authentication-and-sessions)
- **Persistence.** The app, seed, and migrations use the same absolute production `DATABASE_URL`. The private shared directory holds the game and session files. Each release holds the exact commit, pinned dependencies, compiled app and views, static assets, and migrations. A separate path holds secrets. Back up consistent game snapshots off-server and rehearse recovery before inviting external testers. [Database development](../development/database.md)
- **Service and monitoring.** Run under a dedicated system account. systemd starts the app at boot and restarts it on failure. Monitor service status, HTTP availability, disk space, backup freshness, and certificate validity. A public uptime monitor cannot probe a private Serve endpoint. Use a permitted tailnet device for an end-to-end check and the Droplet for the loopback check. Observe logs and set an alert path before external testing.
- **Capacity.** One machine keeps operations simple and remains a single point of failure. Track response time, memory, disk space, and SQLite lock errors under realistic use. Revisit managed PostgreSQL and a shared session store if write contention becomes frequent or more app servers need to share state.

## Public HTTPS cutover plan

This is a plan for a future public launch. The private alpha uses the Tailscale HTTPS hostname. At cutover, accounts and characters stay in the same database, and players sign in again at the new hostname.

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

   Expect an HTTP redirect to the HTTPS URL and HTTP 200 over HTTPS. Test the public HTTPS page on desktop and phone, then sign in with your existing account and compare saved progress. Verify the secure cookie, registration policy, and independent deployment connection in use at cutover. Once the new endpoint is established, retire private Serve access if you no longer need it. A public uptime monitor can now check the public HTTPS address.

**Verification checklist**

- [ ] Public DNS resolves to the intended address and Caddy serves browser-trusted HTTPS. Public HTTP redirects before credentials are submitted.
- [ ] Node stays on loopback. Existing accounts work through public HTTPS and the deploy channel still works.
- [ ] Proxy and certificate monitoring are in place and the alpha URL transition is recorded.
