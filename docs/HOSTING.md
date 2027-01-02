# Hosting

How to install, run and update OwnCashFlow on your own machine. Before you enter real data, go through the [checklist](#checklist) at the end.

## Before you start

You need:

- **A machine that stays on,** with a 64-bit Intel, AMD or ARM processor and Linux. A small server or a mini PC is enough.
- **Docker Engine 25 or newer** with the [Compose plugin](https://docs.docker.com/compose/install/). `docker version` and `docker compose version` show what you have.
- **1 GB of free memory for the app,** so a machine with 2 GB in total. Without use, the app takes 300 to 650 MB. With more free memory it also uses more, because Java clears its memory later.
- **5 GB of free disk space.** A new installation downloads about 350 MB and takes about 1.3 GB. During an update, the old and the new version are both there. Your data is small: ten years with ten entries a day take about 40 MB in the database and 3 MB in each backup.

### Which way of access fits

By default, the app can be opened only on the machine it runs on. Decide now how other devices reach it:

| Your situation | Recommendation |
|---|---|
| Only your household uses it, and you have no reverse proxy | [A VPN](#through-a-vpn). The app has no port open to the internet, so strangers can't even try to sign in |
| You already run a reverse proxy | [Use it](#behind-a-reverse-proxy) |
| You have a domain and a server that can be reached from the internet | [Caddy](#https-with-caddy), which comes as an optional part of the setup, and [two-factor sign-in](#two-factor-sign-in) for every member |

Never open the port of the app itself, 3000 by default, to the internet: it has no encryption.

## Setup

1. Create a folder and download the three files you need:

   ```sh
   mkdir owncashflow
   cd owncashflow
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/compose.yaml
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/backup.sh
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/.env.example
   cp -i .env.example .env
   ```

2. Create a password with `openssl rand -hex 32` and enter it in `.env` as `DB_PASSWORD`. The file also explains the optional settings.
3. Start the app:

   ```sh
   docker compose up --detach --wait
   ```

4. Open <http://localhost:3000> and sign in. The username is `owner`, and this shows the password, which is logged only once, at the first start:

   ```sh
   docker compose logs backend | grep "Temporary password"
   ```

The page `/status` shows the app version and the schema version without signing in.

To use the app from other devices, continue with [access from other devices](#access-from-other-devices).

Run these in the same folder:

| Command | Effect |
|---|---|
| `docker compose logs` | Shows what the services report |
| `docker compose run --rm backup now` | Saves a [backup](#backups) |
| `docker compose run --rm backup restore <file>` | [Replaces all data](#restoring-a-backup) with that of a backup |
| `docker compose down` | Stops the app and keeps your data |
| `docker compose down --volumes` | Stops the app and **deletes all data** |

If something goes wrong, see [when something doesn't work](#when-something-doesnt-work).

## Access from other devices

### Through a VPN

A VPN connects your phones and computers to the server through an encrypted tunnel, also when you are away. [WireGuard](https://www.wireguard.com/quickstart/) is a common one, and many routers have a VPN built in. Setting it up isn't part of this guide.

1. Best run the VPN on the machine with the app. In `.env`, set `BIND_ADDRESS` to the address of this machine inside the VPN, such as:

   ```sh
   BIND_ADDRESS=10.8.0.1
   ```

2. Apply it:

   ```sh
   docker compose up --detach --wait
   ```

3. On a device that is connected to the VPN, open `http://10.8.0.1:3000`, with your address. At home, the devices need the VPN too.

- **If the VPN ends at your router,** set `BIND_ADDRESS` to the address of this machine in the home network instead. Between the router and this machine, the connection is then not encrypted, and every device at home can open the app. So others in your home network could read passwords. If you don't trust all of them, use the first way or a reverse proxy.
- **The VPN has to be up before the app starts.** Otherwise Docker can't use the address, and the app is missing after a restart of the machine. The command from step 2 starts it then.
- **`localhost` no longer works** once `BIND_ADDRESS` is set. Use the new address on the machine itself too.

Then [test that the port is closed to everyone else](#test-the-firewall-from-outside).

### Behind a reverse proxy

The app speaks only plain HTTP. Without encryption, others on the network can read passwords, so use it that way only on the machine itself. For everything else, let a reverse proxy handle HTTPS. In [Nginx Proxy Manager](https://nginxproxymanager.com):

1. Add a proxy host with your domain name. Choose the scheme `http`, and enter the address of the machine that runs the app and its port, 3000 by default.
2. On the "SSL" tab, choose a certificate and turn on "Force SSL".

The default `BIND_ADDRESS=127.0.0.1` can't be reached by a proxy in another container or on another machine. In `.env`, set it to an address of this machine that the proxy can reach, run `docker compose up --detach --wait`, and close the port to everyone but the proxy. [Test that from another device](#test-the-firewall-from-outside), because ports published by Docker can bypass firewalls such as `ufw`.

Any other proxy works too if it passes on the original `Host` header and sends `X-Forwarded-Proto: https`. Nginx Proxy Manager does both by default. A wrong setup fails in two ways:

| What is missing | What happens |
|---|---|
| The original `Host` | Pages open, but every form fails, including signing in. `docker compose logs frontend` shows an error about the `origin` header |
| `X-Forwarded-Proto: https` | Everything seems to work, but the session cookie isn't marked `Secure`, so the browser would also send it without encryption. The browser's developer tools show the mark next to the cookie `owncashflow_session` |

What someone searches for in the notes is part of the address of the page. The app doesn't log it, but it can appear in the access log of the proxy and stays in the history of the browser. If others can read that log, turn it off or leave out the part of the address after the `?`. Amounts, names and the notes themselves are never in an address.

### HTTPS with Caddy

If you have no reverse proxy, but a domain and a server that can be reached from the internet, an optional file adds [Caddy](https://caddyserver.com). It gets a certificate from [Let's Encrypt](https://letsencrypt.org), renews it and leads HTTP to HTTPS. If you already run a proxy, [use that](#behind-a-reverse-proxy): both would need the same ports.

Before you start:

- **The domain** has to lead to your server. Set its A record to the IPv4 address. Add an AAAA record only if the server can be reached over IPv6 too.
- **Ports 80 and 443** have to be reachable from the internet and not in use by another program. Open them in the firewall of your provider, or forward them in your router at home. Let's Encrypt checks over them that the domain is yours, also for each renewal.
- **Docker Compose** has to be 2.23.1 or newer. `docker compose version` shows it.
- **With rootless Docker,** ports below 1024 are refused until you [allow them on the host](https://docs.docker.com/engine/security/rootless/tips/#exposing-privileged-ports).

Then run this in the folder with `compose.yaml`:

1. Download the file:

   ```sh
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/main/deploy/compose.caddy.yaml
   ```

2. Add both lines to `.env`, with your domain and without `https://`. If `BIND_ADDRESS` is set there, remove it: Caddy reaches the app inside Docker, and others could otherwise still use the app without encryption:

   ```sh
   COMPOSE_FILE=compose.yaml:compose.caddy.yaml
   DOMAIN=money.example.org
   ```

3. Start it:

   ```sh
   docker compose up --detach --wait
   ```

4. Open `https://` and your domain. The certificate can take a minute. If the page doesn't open, `docker compose logs caddy` says why. Usually the domain leads elsewhere or a port is closed.

Now everyone on the internet can open the sign-in page. Every member should therefore turn on [two-factor sign-in](#two-factor-sign-in).

- **What Let's Encrypt learns:** your domain and the IP address of your server, nothing from the app. It publishes every certificate with its domain in public lists, where anyone can find it. So choose a name that reveals nothing. Caddy contacts no other service.
- **Browsers insist on HTTPS:** whoever has opened the app once can reach this domain only with HTTPS for a year after the last visit, also on other ports and after you turn Caddy off. This protects passwords in foreign networks. Don't use a domain on which something else needs plain HTTP. Subdomains aren't affected.
- **What Caddy logs:** certificates and errors, but no addresses of pages and no IP addresses. What someone searches for is therefore not in its log.
- **The certificate and its key** are in a volume of their own. They aren't in the backups, and Caddy gets a new certificate on a new server. `docker compose down --volumes` deletes them together with all data.
- **To turn it off,** remove both lines from `.env` and run `docker compose up --detach --wait --remove-orphans`. Without the last option, Caddy keeps running. The certificate stays; `docker volume rm owncashflow_caddy` deletes it.

### Test the firewall from outside

A rule in the firewall is no proof: Docker can open its ports past firewalls such as `ufw`. So test it.

1. On the server, run this in the folder with `compose.yaml`:

   ```sh
   docker compose ps
   ```

   The column "PORTS" shows who can reach each port. With `127.0.0.1:` in front, only this machine can. With another address, everyone who can reach that address, unless a firewall stops them. `0.0.0.0` means all addresses of the machine. Ports without an arrow (`->`) are open only inside Docker.

2. From a device **outside** your network, try every address and port that others must not reach. A phone with Wi-Fi and VPN turned off will do: open `http://<public address>:3000/status` in its browser. At home, the public address is the one your router shows. On a computer elsewhere, use this:

   ```sh
   curl --max-time 5 http://<public address>:3000/status
   ```

   An error, such as "Could not connect" or "timed out", is what you want. If you get a page, the port is open: set `BIND_ADDRESS` to an address that can't be reached from outside, or close the port in the firewall of your provider or router.

3. If only a proxy or Prometheus should reach a port, repeat this from another device **inside** your network, with the address of the server there.

Test again after changing `BIND_ADDRESS`, `METRICS_BIND_ADDRESS`, the firewall or the router. With metrics on, test their port too, 9464 by default. With Caddy, ports 80 and 443 have to answer, and 3000 must not.

## Settings

All settings are in the file `.env`. Only `DB_PASSWORD` is required. To apply a change, run this in the folder with `compose.yaml`:

```sh
docker compose up --detach --wait
```

To turn Caddy off, add `--remove-orphans`, as [described there](#https-with-caddy). Otherwise it keeps running, and the app stays reachable from the internet.

| Setting | Default | What it does |
|---|---|---|
| `DB_PASSWORD` | none, required | Password of the database. Set it once, before the first start: [changing it later](#when-something-doesnt-work) takes another step |
| `APP_VERSION` | `latest` | Version of the app, such as `0.9.0`. With `latest`, each `docker compose pull` gets the newest stable one. See [updating](#updating) |
| `BIND_ADDRESS` | `127.0.0.1` | Address of this machine where the app can be reached. See [access from other devices](#access-from-other-devices) |
| `PORT` | `3000` | Port of the app |
| `COMPOSE_FILE` | `compose.yaml` | The files Docker Compose uses. Turns on [Caddy](#https-with-caddy) with `compose.yaml:compose.caddy.yaml` |
| `DOMAIN` | none, required with Caddy | Domain for [Caddy](#https-with-caddy), without `https://` |
| `ACTION_LOG` | `on` | `on` or `off`: whether the app records who did what. See [log of actions](#log-of-actions) |
| `MIN_PASSWORD_LENGTH` | `12` | Shortest password someone can choose, 1 to 64. Lower it only [on a test server](#shorter-passwords-on-a-test-server) |
| `BACKUP_DIR` | `./backups` | Folder for the [backups](#backups) |
| `DAILY_BACKUPS` | none, off | Turns on [daily backups](#daily-backups) and says how many to keep |
| `METRICS_TOKEN` | none, off | Turns on [metrics](#metrics). At least 32 characters |
| `METRICS_BIND_ADDRESS` | `127.0.0.1` | Address of this machine where Prometheus reaches the metrics |
| `METRICS_PORT` | `9464` | Port of the metrics |

## Accounts

### Lost owner password

The first password of the owner is only in the log of the first start, as described in step 4 of the setup. If you missed it, or lost the password you chose later, set a new temporary one. Run it in the folder with `compose.yaml`, whether the app is running or not:

```sh
docker compose run --rm backend reset-owner-password
```

It prints the username and the new password, which has to be changed at the next sign-in, and signs the owner out everywhere. If the [log of actions](#log-of-actions) is on, it shows that the password was reset, but not by whom. Other members aren't affected; the owner resets their passwords in the app.

Sign in soon and change it: if Docker on your machine sends the output of containers to the system log, the password is there too.

After too many failed sign-ins, the app also refuses the new password for a while, and the command can't change that. Wait up to 15 minutes, or run `docker compose restart backend`.

Two-factor sign-in stays on. If you lost the phone too, see [Lost phone](#lost-phone).

### Two-factor sign-in

Each member can protect their account with a second step: at sign-in, the app then also asks for a 6-digit code from an authenticator app on the phone. It is off until someone turns it on for themselves.

1. Install an authenticator app, such as Aegis, 2FAS or Google Authenticator. It needs no connection to the server.
2. In OwnCashFlow, open "Account" in the menu, choose "Turn on" under "Two-factor sign-in" and enter your password.
3. Add the account to the authenticator app: open the link on the phone itself, scan the QR code from another screen, or type the key.
4. Enter the code that the authenticator app shows. This signs you out on all other devices.
5. Keep the ten recovery codes in a safe place, but not only on the phone. Each replaces a code from the app once. They are shown only this one time.

The account page shows how many recovery codes are left, creates new ones and turns two-factor sign-in off. All of that needs only your password, so if you lose the phone, you can still do it on a device where you are signed in. A new password doesn't turn it off.

- **The clocks have to be right.** The codes depend on the time. If right codes are refused, compare the clocks of the phone and the server with the real time: more than about 30 seconds of difference is too much. Let both set their time automatically. On the server, `date` shows it.
- **Backups contain the secrets behind the codes,** and so does the database. Whoever can read them can calculate your codes, but still needs your password to sign in. This is one more reason to [encrypt copies of backups](#copying-backups-elsewhere).
- **After 10 wrong codes,** the account accepts no more for up to 24 hours. `docker compose restart backend` lifts that at once.

#### Lost phone

If you lose the phone, sign in with a recovery code. If those are lost too, the password alone is not enough, and a new password doesn't help either. Someone else then has to turn two-factor sign-in off. This signs you out everywhere, also on the lost phone, and your password stays the same. Afterwards you can turn it on again with a new phone. Until then, the password alone protects the account: if someone else might know it, change it too.

- **For a member,** the owner opens "Members" and chooses "Turn off two-factor sign-in" in the menu next to the name. The badge "Two-factor" shows who uses it. Only the owner sees both.
- **For the owner,** run this in the folder with `compose.yaml`, whether the app is running or not:

  ```sh
  docker compose run --rm backend turn-off-owner-two-factor
  ```

If the [log of actions](#log-of-actions) is on, it shows both.

### Shorter passwords on a test server

A password that someone chooses needs at least 12 characters. On a server that you only use for testing, you can allow shorter ones: set `MIN_PASSWORD_LENGTH` in `.env` to a number from 1 to 64, such as `MIN_PASSWORD_LENGTH=4`, and run this in the folder with `compose.yaml`:

```sh
docker compose up --detach --wait
```

**Don't lower it on a server with real data,** because short passwords are easy to guess. Below 12, the backend therefore logs a warning at each start. The setting applies when someone chooses a password. Existing passwords keep working, also after you raise the number, so change short ones yourself. With any other value, the backend doesn't start, and `docker compose logs backend` names the setting.

### Log of actions

On the page "Log", the owner of the household sees who did what in the app and when: changes to entries, categories, members and accounts, with the old and new values, and sign-ins. Deleted entries stay readable there. The app tells every member so once, before they go on using it. The log is on by default.

To turn it off, set `ACTION_LOG=off` in `.env` and run this in the folder with `compose.yaml`:

```sh
docker compose up --detach --wait
```

While the log is off, nothing is recorded and the page is hidden. Older actions stay in the database and show again once you set `ACTION_LOG=on`. The log then also shows when it was turned off and on. After changing the setting, run the command above before you [reset the owner's password](#lost-owner-password): the reset already follows the new setting, so it could otherwise be missing from the log without a visible gap. With any other value, the backend doesn't start, and `docker compose logs backend` names the setting.

Nobody can change or delete actions in the app. Whoever has access to the database can, so the log proves nothing against the person who runs the server.

## Backups

This saves all data in one file, also while the app is running. Run it in the folder with `compose.yaml`, which also needs `backup.sh` from step 1 of the setup:

```sh
mkdir -p backups
docker compose run --rm backup now
```

The file is called `manual-<time>.dump`, with the time in UTC, and is in the folder `backups`. To use another folder, set `BACKUP_DIR` in `.env`. Create the folder yourself, as above: if Docker has to create it, it can belong to `root`, and then so do the backups. The app never deletes a file made with this command.

- **A backup isn't encrypted.** It contains all entries, the log of actions, the hashes of the passwords and the secrets of the [two-factor sign-in](#two-factor-sign-in). Only the owner of the folder can read the file. Sign-ins aren't in it, and neither is `.env`.
- **[Copy the backups to another disk or machine](#copying-backups-elsewhere).** A backup on the same disk doesn't help when the disk fails.
- **If the command fails,** it says why and leaves no file. A file with this name is therefore complete.

### Daily backups

To get a backup every day, create the folder `backups` as above, set how many to keep in `.env`, such as `DAILY_BACKUPS=30`, and run this in the folder with `compose.yaml`:

```sh
docker compose up --detach --wait
```

The service `backup` then keeps running. At its start and every hour, it checks whether the backup of the day is there, and makes it if not, so a machine that was off catches up. The file is called `daily-<date>.dump`. Days are in UTC. In a new app, the first backup is made within an hour after you set up the household.

- **Only the newest daily backups are kept,** as many as you set. Older ones are deleted only once the backup of the day is there, so failures never use up the good ones. A lower number applies as soon as you run the command above. Files with other names, such as those of `backup now`, are never deleted.
- **To see whether it works,** run `docker compose ps`. The service `backup` is "unhealthy" when there is no daily backup from the last 26 hours, and `docker compose logs --timestamps backup` says why. It tries again every hour. The app itself doesn't show failures and keeps working. While the service is unhealthy, `docker compose up --detach --wait` can end with an error although the app runs.
- **With a value that isn't a whole number above 0,** the service doesn't run, and its log names the setting.
- **To turn it off,** remove the setting and run the command above again. The backups stay.

They are on the same disk as the app, so [copy them elsewhere](#copying-backups-elsewhere) too.

### Copying backups elsewhere

Keep at least one copy in another place, so that a fire or a theft doesn't take everything. Encrypt it before it leaves the machine, because a backup contains everything you have entered. For a single file, GnuPG is enough, which most Linux systems have. It asks for a password:

```sh
gpg --symmetric backups/manual-2026-12-29T155706Z.dump
```

Copy the new file, which ends with `.gpg`. To get the backup back:

```sh
gpg --output manual-2026-12-29T155706Z.dump --decrypt manual-2026-12-29T155706Z.dump.gpg
```

For daily backups, use a program that copies the folder every day by itself and encrypts it, such as [restic](https://restic.net) or [BorgBackup](https://www.borgbackup.org).

**Keep the password of the copies somewhere other than on this machine.** Without it, nobody can read them, and nobody can reset it. You don't need a copy of `.env` to restore: a new installation can have a new `DB_PASSWORD`.

### Restoring a backup

This **replaces all data** with that of the backup. What was entered after the backup is then no longer in the app. Run it in the folder with `compose.yaml`, with the name of a file in the folder for backups:

```sh
docker compose stop backend
docker compose run --rm backup restore manual-2026-12-29T155706Z.dump
docker compose up --detach --wait
```

- **Restore only your own backups.** A backup can contain commands that run with full rights in the database, so one from someone else could do anything there.
- **The present data is saved first,** as `before-restore-<time>.dump` in the same folder. If you restored the wrong backup, restore this file. The app never deletes it, so remove it yourself once you don't need it.
- **If the command refuses or fails,** it says why and what to do, and the present data stays as it was. It refuses while the app is running, when the file is damaged, and when the backup is from a newer version of the app.
- **Everyone has to sign in again,** with the password they had when the backup was made. If you don't remember the owner's, [set a new one](#lost-owner-password).
- **A backup from an older version** is brought up to date when the app starts.
- **The [log of actions](#log-of-actions)** is also that of the backup. If it is on, it shows that a backup was restored and when that backup was made.

For a new server, see [moving to another machine](#moving-to-another-machine), or [when the old machine is gone](#when-the-old-machine-is-gone).

### Testing a restore

Restore a backup once before you rely on them, best from the copy you keep elsewhere. This uses a second, separate app on the same machine, so your real data stays as it is. It needs about 1 GB of free memory for that time.

1. In the folder with `compose.yaml`, create a folder for the test next to it, with the same files and the backup:

   ```sh
   mkdir -p ../owncashflow-test/backups
   cp compose.yaml backup.sh ../owncashflow-test
   cp backups/manual-2026-12-29T155706Z.dump ../owncashflow-test/backups
   cd ../owncashflow-test
   ```

2. Create a new file `.env` there with these lines. **Don't copy the real one.** It could, for example, make the test use your real folder for backups. If you set `APP_VERSION` in the real one, add that line too:

   ```sh
   COMPOSE_PROJECT_NAME=owncashflow-test
   DB_PASSWORD=only-for-this-test
   PORT=3001
   ```

3. Start the app and restore the backup. **Keep `--project-name owncashflow-test` in every command.** It makes sure that they change only the test, never your real app:

   ```sh
   docker compose --project-name owncashflow-test up --detach --wait
   docker compose --project-name owncashflow-test stop backend
   docker compose --project-name owncashflow-test run --rm backup restore manual-2026-12-29T155706Z.dump
   docker compose --project-name owncashflow-test up --detach --wait
   ```

4. Open <http://localhost:3001>, sign in with your usual password and look at the newest entries. On a server without a screen, run `ssh -L 3001:localhost:3001 <server>` on your computer first and open the address there.
5. Delete the test with its data:

   ```sh
   docker compose --project-name owncashflow-test down --volumes
   cd ..
   rm -r owncashflow-test
   ```

## Updating

From version 1.0.0 on, the number says what to expect:

| Version | What it can bring | What you have to do |
|---|---|---|
| `1.0.x` | Fixes | Pull and restart |
| `1.x.0` | Features, new optional settings, changes to the database | Save a backup, perhaps download new files |
| `2.0.0` | A setting, file or step that no longer works as before | Read the upgrade notes first |

- **Supported are updates from the previous version,** such as from any 1.2.x to any 1.3.x, and between fixes of the same version. The database is updated at the start.
- **Skipping more versions normally works too.** It is tested before each release, from every stable version since 0.1.0, but not promised. If it fails, [go back](#going-back-after-an-update) and update step by step: set `APP_VERSION` in `.env` to the next version, such as `1.3.0`, start it, and continue with the one after it.
- **A backup from an older version** can be restored in a newer one, with the same limits as an update, but not the other way round.
- **Only the newest version gets fixes,** also for security. To hear about new ones, choose "Watch", "Custom" and "Releases" on [GitHub](https://github.com/OwnCashFlow/OwnCashFlow). The app itself never looks for updates.
- **The HTTP API can change** in any version. Only the app's own pages use it so far.

Saving a backup first is right for every update:

1. [Save a backup](#backups). You need it if you want to go back:

   ```sh
   docker compose run --rm backup now
   ```

   Version 0.7.0 and older came without this command. If you have one of them, download both files as in step 2 first.

2. Read the [release notes](https://github.com/OwnCashFlow/OwnCashFlow/releases). They say when you need new settings or new versions of `compose.yaml` and `backup.sh`. This replaces both files, including any changes you made to them. If you use [Caddy](#https-with-caddy), download `compose.caddy.yaml` again in the same way, because it sets the version of Caddy:

   ```sh
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/compose.yaml
   curl --fail --remote-name https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/backup.sh
   ```

3. If you set `APP_VERSION` in `.env`, change it to the new version. Otherwise you get the newest stable one.
4. Run in the folder with `compose.yaml`:

   ```sh
   docker compose pull
   docker compose up --detach --wait
   ```

The old version stays on the disk. If you don't set `APP_VERSION`, this deletes it, together with all other images on the machine that have no name any more:

```sh
docker image prune
```

If you set `APP_VERSION`, `docker image ls "owncashflow/*"` lists the versions, and `docker image rm <image ID>` deletes one.

### Going back after an update

Going back works only with a backup from before it, because an update can change the database. What was entered since then is lost. Set `APP_VERSION` in `.env` to the old version, such as `0.8.0`, and restore that backup:

```sh
docker compose pull
docker compose stop backend
docker compose run --rm backup restore <file>
docker compose up --detach --wait
```

Keep the new `compose.yaml` and `backup.sh`: they also work with older versions of the app, from 0.2.0 on. Only 0.1.0 needs the `compose.yaml` of its own version, because the new one checks a page that 0.1.0 doesn't have. Download it after restoring the backup, just before the last command: the old file can't restore. In version 0.7.0, the page "Log" fails after a restore, because that version doesn't know this action. To avoid that, set `ACTION_LOG=off` before you restore.

## Moving to another machine

The new machine needs [the same as the old one](#before-you-start). Nobody can use the app from step 1 until step 5.

1. On the old machine, in the folder with `compose.yaml`, stop the app, so that nobody enters something that would be missing later, and save a backup:

   ```sh
   docker compose stop frontend backend
   docker compose run --rm backup now
   ```

2. Copy the whole folder to the new machine. It contains your settings, and the backups if `BACKUP_DIR` isn't set. Otherwise copy the new backup too. The connection has to be encrypted, as with `scp`:

   ```sh
   cd ..
   scp -r owncashflow <user>@<new machine>:
   ```

3. On the new machine, go to the folder and look through `.env`. `BIND_ADDRESS` and `METRICS_BIND_ADDRESS` have to be addresses of the new machine, and `BACKUP_DIR` has to exist there. If you use [Caddy](#https-with-caddy), change the DNS records of your domain to the new machine now, because Caddy needs them for its certificate.
4. Start the app and restore the backup that you made in step 1:

   ```sh
   docker compose up --detach --wait
   docker compose stop backend
   docker compose run --rm backup restore manual-2026-12-29T155706Z.dump
   docker compose up --detach --wait
   ```

   You don't need the temporary password in the log of the first start: the accounts are those of the backup.

5. Sign in and check that the newest entries are there. Then point your reverse proxy or VPN to the new machine, and [test the firewall](#test-the-firewall-from-outside) again. If you use metrics, change the address in `prometheus.yml`.
6. Check that the copies of your backups now come from the new machine.
7. On the old machine, remove the app, but keep its data for a while:

   ```sh
   docker compose down
   ```

   Once the new machine has run well for some weeks, `docker compose down --volumes` there **deletes the old data**. Then also delete the folder with the backups and `.env`.

If something fails before step 7, run `docker compose down` on the new machine. Point the DNS records, the proxy or the VPN to the old machine again if you have changed them, and start the app there with `docker compose up --detach --wait`. What was entered on the new machine is then missing.

### When the old machine is gone

If only a [copy of a backup](#copying-backups-elsewhere) is left, you need nothing else from the old machine.

1. On the new machine, follow the [setup](#setup) up to step 3, so that the app has started once. `DB_PASSWORD` can be a new one, and you don't need the temporary password of the owner. The app must not be older than the one that made the backup.
2. Create the folder `backups` next to `compose.yaml` and put the backup there, [decrypted](#copying-backups-elsewhere) if it was encrypted.
3. [Restore it](#restoring-a-backup).
4. Enter your other [settings](#settings) in `.env` again. They aren't in the backup.

## Metrics

If you run [Prometheus](https://prometheus.io), it can collect technical metrics of the app: how many sign-ins succeeded and failed, requests with their duration, errors in the log, memory and database connections. They contain no usernames, names, notes, amounts or searched texts. They are off by default.

1. Create a token with `openssl rand -hex 32` and enter it in `.env` as `METRICS_TOKEN`. With fewer than 32 characters, the backend doesn't start, and `docker compose logs backend` names the setting.
2. Run this in the folder with `compose.yaml`:

   ```sh
   docker compose up --detach --wait
   ```

3. Add this to `prometheus.yml`, with your token and the address where Prometheus reaches the app, and restart Prometheus:

   ```yaml
   scrape_configs:
     - job_name: owncashflow
       metrics_path: /actuator/prometheus
       authorization:
         credentials: <METRICS_TOKEN>
       static_configs:
         - targets: ["192.0.2.10:9464"]
   ```

By default, only programs on the machine itself reach the metrics, at `127.0.0.1:9464`. If Prometheus runs in another container or on another machine, set `METRICS_BIND_ADDRESS` in `.env` to an address of this machine that it can reach. `METRICS_PORT` changes the port. Then run the command from step 2 again.

**The metrics use plain HTTP.** On the way to another machine, others on the network could read the token and with it the metrics. The token opens nothing else in the app. Without it, the port only tells whether the app is healthy, at `/actuator/health`. Use a private network, such as a VPN, or a reverse proxy with HTTPS, and close the port to everyone but Prometheus. [Test that from another device](#test-the-firewall-from-outside), because ports published by Docker can bypass firewalls such as `ufw`.

`owncashflow_sign_ins_total` counts the sign-ins since the last start of the backend. Its label `result` says how they ended:

| `result` | Meaning |
|---|---|
| `success` | Signed in |
| `wrong_password` | Wrong password or unknown username |
| `wrong_code` | Right password, but a wrong code of the [two-factor sign-in](#two-factor-sign-in) |
| `blocked` | Refused after too many failed attempts |

Many failures in a short time can mean that someone is guessing passwords.

### Grafana dashboard

For [Grafana](https://grafana.com/oss/grafana/), there is a dashboard with the state of the app, sign-ins, requests and resources. Connect Prometheus as above and add it to Grafana as a data source first.

1. Download [`grafana-dashboard.json`](https://raw.githubusercontent.com/OwnCashFlow/OwnCashFlow/v0.9.0/deploy/grafana-dashboard.json).
2. In Grafana, open "Dashboards", choose "New", then "Import", and upload the file.
3. Choose your Prometheus and then "Import".

If you changed the `job_name` in `prometheus.yml`, enter yours under "Job" at the top. Requests don't include the health checks, which Docker sends all the time.

### Alerts

The app sends no alerts itself. These two queries are a start for alert rules in Prometheus or Grafana. `owncashflow` is the `job_name` from step 3 above.

| Alert | Query |
|---|---|
| The app has not been reachable for 5 minutes | `count(max_over_time(up{job="owncashflow"}[5m]) == 0)` |
| More than 20 failed sign-ins in an hour | `sum(increase(owncashflow_sign_ins_total{job="owncashflow", result!="success"}[1h])) > 20` |

Both return nothing while all is well. In Grafana, therefore use the condition "is above 0" and set the state for no data to "Normal".

The first one also fires when only the metrics can't be reached, for example because of a wrong token. It doesn't notice when only the database is down. Choose the number in the second one so that the usual typing errors of your household stay below it.

To turn metrics off, remove `METRICS_TOKEN` and run the command from step 2 again. `docker compose ps` then still shows a random port on the way to 9464, but nothing answers there.

## When something doesn't work

Start with these two commands in the folder with `compose.yaml`. The first shows which service isn't "healthy", the second what it reports:

```sh
docker compose ps --all
docker compose logs --tail 50 <service>
```

**The app doesn't start**

| What you see | Cause and solution |
|---|---|
| `required variable DB_PASSWORD is missing a value` | `.env` is missing, has no password, or you are in another folder. See step 2 of the [setup](#setup) |
| `port is already allocated` or `address already in use` | Another program uses the port. Set another `PORT` in `.env`. Caddy needs 80 and 443, so stop the other program |
| `cannot assign requested address` | `BIND_ADDRESS` or `METRICS_BIND_ADDRESS` is not an address of this machine, or the VPN isn't up yet. Correct it, or start the VPN, and run `docker compose up --detach --wait` |
| `backend` is "Restarting", and its log says `password authentication failed` | `DB_PASSWORD` was changed after the first start. Enter the old one again. If you no longer have it, see [below](#lost-database-password) |
| `backend` is "Restarting", and its log says `Invalid value` or `must have at least 32 characters` | The log names the setting with the wrong value. The [table](#settings) says what is allowed |
| The log of `database` says `database "owncashflow" does not exist` | The very first start was interrupted. Only if you have never used the app, run `docker compose down --volumes`, which **deletes all data**, and start again |
| `bind source path does not exist` with `backup.sh` | The file `backup.sh` is missing next to `compose.yaml`. Download it as in the [setup](#setup) |
| A service stops again and again, without an error in its log | The machine may be out of memory. `free -h` shows how much is left, and [this much](#before-you-start) is needed |

**The app runs, but**

| What you see | Cause and solution |
|---|---|
| The page doesn't open on another device | By default, only the machine itself can open it. See [access from other devices](#access-from-other-devices) |
| Every form fails behind a proxy, also signing in | The proxy doesn't pass on the original `Host`. See [behind a reverse proxy](#behind-a-reverse-proxy) |
| No certificate, or the domain doesn't open with Caddy | `docker compose logs caddy` says why. Usually the domain leads elsewhere or a port is closed. See [HTTPS with Caddy](#https-with-caddy) |
| The password of the owner is lost | [Set a new one](#lost-owner-password) |
| The app refuses every sign-in for a while, also with the right password | There were too many failed attempts. Wait 15 minutes, or run `docker compose restart backend` |
| Right codes of the authenticator app are refused | The clock of the phone or the server is wrong. See [two-factor sign-in](#two-factor-sign-in) |
| The phone with the authenticator app is lost | Use a recovery code, or see [lost phone](#lost-phone) |
| `backup` is "unhealthy" | There is no recent daily backup. `docker compose logs --timestamps backup` says why. See [daily backups](#daily-backups) |
| A setting has no effect | Check that its line in `.env` doesn't start with `#`, and run `docker compose up --detach --wait`. An old `compose.yaml` ignores newer settings, so [download the new one](#updating) |

If none of this helps, [open an issue](https://github.com/OwnCashFlow/OwnCashFlow/issues) with the version from the page `/status` and the error. Issues are public, so remove names, domains, addresses, passwords and amounts first. Report security problems [privately](../SECURITY.md).

### Lost database password

Run these steps in the folder with `compose.yaml`:

1. Create a new password with `openssl rand -hex 32` and enter it in `.env` as `DB_PASSWORD`. Don't make one up: characters such as `$` have a special meaning in this file.
2. Set the same password in the database, while `database` is running. This asks for it twice:

   ```sh
   docker compose exec database psql --username owncashflow --command '\password'
   ```

3. Start the app again:

   ```sh
   docker compose up --detach --wait
   ```

## Checklist

Before you enter real data:

1. `docker compose ps` shows `database`, `backend` and `frontend` as "healthy".
2. The owner has changed the temporary password. Nobody shares an account.
3. From other devices, the app opens only through a VPN or with `https://`.
4. [From outside](#test-the-firewall-from-outside), neither port 3000 nor the port of the metrics answers.
5. If the app can be reached from the internet, every member uses [two-factor sign-in](#two-factor-sign-in) and keeps the recovery codes somewhere other than on the phone.
6. `MIN_PASSWORD_LENGTH` isn't set, and only you can read `.env`. `chmod 600 .env` takes care of that.
7. [Daily backups](#daily-backups) are on, and `backup` is "healthy" too.
8. An encrypted [copy of the backups](#copying-backups-elsewhere) goes to another place, and its password isn't only on this machine.
9. You have [restored a backup once](#testing-a-restore).
10. The machine installs its security updates, and you hear about [new versions](#updating) of the app.
