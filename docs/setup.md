# Setup

## 1. Prepare the logged-in ego-browser profile

This project uses `ego-browser` so the JD session stays in the browser profile instead of being copied into a config file or log.

Option A: import an existing Chrome profile that is already logged into JD:

```bash
ego-browser import list
ego-browser import --browser chrome --profile Default --no-default
ego-browser nodejs -e 'console.log(await profiles())'
```

Option B: open the ego lite app, log into JD in a profile, and note the profile name from the `profiles()` output.

Put that profile name into `config.local.json`:

```json
{
  "profileName": "JD",
  "macosNotification": true
}
```

`config.local.json` is ignored by git. Never put cookies or passwords in it.

## 2. Run manually

```bash
./bin/jd-bean-keeper
```

The launcher:

- takes a single-instance lock in `var/.run.lock`
- writes an absolute-import boot file because `ego-browser nodejs` reads its program from stdin and stdin modules have no useful `import.meta.url`
- sends a macOS notification unless `macosNotification` is false
- appends output to `var/logs/launchd.log` and a one-line JSON summary to `var/logs/runs.jsonl`

## 3. Install the daily job

```bash
./deploy/macos/install.sh
launchctl print gui/$(id -u)/dev.jdbeankeeper.daily
```

The LaunchAgent label is `dev.jdbeankeeper.daily`, installed at `~/Library/LaunchAgents/dev.jdbeankeeper.daily.plist`. It runs daily at 09:07 local time.

To test a scheduled run immediately:

```bash
launchctl kickstart -k gui/$(id -u)/dev.jdbeankeeper.daily
```

To pause or remove:

```bash
launchctl bootout gui/$(id -u)/dev.jdbeankeeper.daily
./deploy/macos/uninstall.sh
```

To change the time, edit `deploy/macos/daily.plist.template`, then re-run `./deploy/macos/install.sh`.

## 4. Read the output

```bash
cat var/reports/latest.md
tail -n 80 var/logs/launchd.log
tail -n 1 var/logs/runs.jsonl | python3 -m json.tool
```

If the log contains `LOGIN_REQUIRED`, log in to JD again inside the ego-browser profile and rerun. The project never tries to bypass a captcha or risk challenge.

## 5. Tests and development

```bash
npm test
node --check src/run.mjs
```

The unit tests cover the pure date/time and report-rendering logic. Browser flows need a real logged-in profile; they are intentionally not part of CI.
