# Setup

## 1. Install

From npm (recommended for running the tool):

```bash
npm install -g jd-bean-keeper
```

From source (for development or local scheduling scripts):

```bash
git clone https://github.com/algovate/jd-bean-keeper.git
cd jd-bean-keeper
npm test
```

## 2. Prepare the logged-in ego-browser profile

This project uses `ego-browser` so the JD session stays in the browser profile instead of being copied into a config file or log.

Option A: import an existing Chrome profile that is already logged into JD:

```bash
ego-browser import list
ego-browser import --browser chrome --profile Default --no-default
ego-browser nodejs -e 'console.log(await profiles())'
```

Option B: open the ego lite app, log into JD in a profile, and note the profile name from the `profiles()` output.

Put that profile name in the config file:

- Source checkout: `<repo>/config.local.json`
- npm global install: `~/.config/jd-bean-keeper/config.json`

```json
{
  "profileName": "JD",
  "macosNotification": true
}
```

`config.local.json` is ignored by git. Never put cookies or passwords in either config file. When both files exist, the checkout-local file wins.

## 3. Run manually

From npm:

```bash
jd-bean-keeper --version
jd-bean-keeper
```

From source:

```bash
./bin/jd-bean-keeper
```

The launcher:

- takes a single-instance lock in `~/.local/state/jd-bean-keeper/.run.lock`
- writes an absolute-import boot file because `ego-browser nodejs` reads its program from stdin and stdin modules have no useful `import.meta.url`
- sends a macOS notification unless `macosNotification` is false
- appends output to `~/.local/state/jd-bean-keeper/logs/launchd.log` and a one-line JSON summary to `~/.local/state/jd-bean-keeper/logs/runs.jsonl`

## 4. Install the daily job

From source:

```bash
./deploy/macos/install.sh
```

From an npm global install:

```bash
bash "$(npm root -g)/jd-bean-keeper/deploy/macos/install.sh"
```

Check it:

```bash
launchctl print gui/$(id -u)/dev.jdbeankeeper.daily
```

The LaunchAgent label is `dev.jdbeankeeper.daily`, installed at `~/Library/LaunchAgents/dev.jdbeankeeper.daily.plist`. It runs daily at 09:07 local time.

To test a scheduled run immediately:

```bash
launchctl kickstart -k gui/$(id -u)/dev.jdbeankeeper.daily
```

To pause or remove (for an npm global install, run the uninstall script from `$(npm root -g)/jd-bean-keeper/deploy/macos/uninstall.sh`):

```bash
launchctl bootout gui/$(id -u)/dev.jdbeankeeper.daily
./deploy/macos/uninstall.sh
```

To change the time, edit `deploy/macos/daily.plist.template`, then re-run `./deploy/macos/install.sh`.

## 5. Read the output

```bash
cat ~/.local/state/jd-bean-keeper/reports/latest.md
tail -n 80 ~/.local/state/jd-bean-keeper/logs/launchd.log
tail -n 1 ~/.local/state/jd-bean-keeper/logs/runs.jsonl | python3 -m json.tool
```

If the log contains `LOGIN_REQUIRED`, log in to JD again inside the ego-browser profile and rerun. The project never tries to bypass a captcha or risk challenge.

## 6. Tests and development

```bash
npm test
node --check src/run.mjs
```

The unit tests cover the pure date/time and report-rendering logic. Browser flows need a real logged-in profile; they are intentionally not part of CI.

## 7. npm publishing (maintainers)

```bash
npm test
npm pack --dry-run
npm publish --access public
```

The package name is `jd-bean-keeper` on `https://registry.npmjs.org/`.
