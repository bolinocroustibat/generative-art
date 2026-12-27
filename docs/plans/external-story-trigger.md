# Trigger the daily story from the server

Status: in progress (trigger in place; waiting for its first run, 2026-12-28 at 07:00 UTC)

## Where it stands

- Done in the infrastructure repository instead of `ops/story-trigger/` here: the `websites` role deploys a trigger script (curl with retries, token from an encrypted vars file) and a systemd timer through its `systemd_timer` role, at `*-*-* 07:00:00 UTC`.
- Done here: `schedule:` removed from `story.yaml`, header comment and `AGENTS.md` updated.
- Not done: the guard against a second story on the same day (step 5, optional) and the failure alert (Later).
- Left: check the first run (see Verification), then delete this plan.

## Context

`.github/workflows/story.yaml` has `schedule: cron` since 2026-12-25 and GitHub has never created a single scheduled run for it: not at 07:00 UTC (first cron), not at 06:23 UTC (second cron). No failed or skipped run either, and no GitHub incident on those days. The file is on `main`, the workflow is active, Actions is enabled, and `workflow_dispatch` runs work. GitHub documents scheduled runs as best effort and gives no way to see why a schedule is not registered, so changing the time again is not a fix.

The server that hosts the site already receives the image (rsync to `/stories/`) and is always on: it can call the GitHub API at a fixed time to run the workflow.

## Decisions

### Where the job runs: GitHub-hosted runner, not a runner on the server

The server only triggers the run (`workflow_dispatch` through the API); the rendering and the publishing stay on `ubuntu-latest`, as today.

- **Nothing to install on the server**: rendering needs Bun, the dependencies and Chromium with its system libraries (`playwright install --with-deps`). On a GitHub runner they come with each run; on the server they must be installed and kept up to date, next to the site.
- **No self-hosted runner on a public repository**: GitHub advises against it, because a workflow from a pull request can run code on the machine. Here that machine serves the site and holds its files.
- **The secrets stay in GitHub**: the Instagram token and the SSH key do not need a copy on the server. The server only needs a GitHub token that can do one thing: run workflows in this repository.
- **The manual run and the logs stay as they are**: Actions tab, artifact with the image, `gh workflow run story.yaml -f dry_run=true`.

Running `scripts/story.ts` and `scripts/publish-story.ts` directly on the server, without Actions, has the same costs as a self-hosted runner (Chromium on the server, secrets copied there) and loses the Actions logs. Rejected for the same reasons.

### Where the cron lives: a systemd timer on the host, its files in the repository

The trigger is one HTTPS request. A container for it would have to stay running all day only to wait for 07:00 (a cron inside the image, such as `crond` or supercronic), with an image to keep up to date and Docker to install if the server does not already have it. A systemd timer on the host is simpler and covers what matters:

- `OnCalendar=*-*-* 07:00:00 UTC`: the time is written in UTC whatever the server's time zone (08:00 in Paris in winter, 09:00 in summer; `Europe/Paris` instead of `UTC` keeps a fixed local time). The top of the hour is fine: the load that delays GitHub's scheduled runs at minute 0 does not apply to a `workflow_dispatch` call.
- `Persistent=true`: if the server was off at 07:00, the run starts when it comes back.
- Logs in journald (`journalctl -u story-trigger`), the last and next run in `systemctl list-timers`.

The unit files and the script are versioned in the repository (`ops/story-trigger/`), so the setup is not lost if the server is reinstalled. The deploy does not copy them (`ops/` is not part of `dist/`): they are installed by hand once, as described in a README in that folder.

Docker Compose would only be the better choice if the server already ran all its services with Compose and was administered that way: then the trigger would be one more service in the same file, with the same tooling. In that case, use a small image with supercronic and the same script, and keep `TZ=UTC`.

If systemd is not available, a line in the user's crontab does the same job (`CRON_TZ=UTC` where supported), without the catch-up after downtime.

## Approach

1. **GitHub token**: a fine-grained personal access token, repository access limited to `generative-art`, permission "Actions: Read and write" only. Give it an expiry date and note it in a calendar: when it expires, the trigger fails with a 401 (visible in the logs, see Verification).
2. **Script** `ops/story-trigger/trigger.sh`:
   - reads the token from `/etc/story-trigger.env` (mode 600, owned by the user that runs the timer; never in the repository);
   - `POST https://api.github.com/repos/bolinocroustibat/generative-art/actions/workflows/story.yaml/dispatches` with `{"ref":"main"}`, headers `Authorization: Bearer`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version`;
   - expects HTTP 204; otherwise retries 3 times, 5 minutes apart, then exits non-zero so the failure shows in `systemctl status`.
3. **Units** `ops/story-trigger/story-trigger.service` (`Type=oneshot`, `EnvironmentFile=/etc/story-trigger.env`, unprivileged user) and `story-trigger.timer` (see above), plus `ops/story-trigger/README.md` with the install commands (`cp` to `/etc/systemd/system/`, `systemctl daemon-reload`, `systemctl enable --now story-trigger.timer`).
4. **Workflow**: remove `schedule:` from `story.yaml`, so that a schedule that GitHub suddenly starts honouring cannot post a second story on the same day (`concurrency` queues a second run, it does not cancel it). Update the header comment: the run comes from the server.
5. **Guard against a second story** (optional, cheap): a step at the top of `story.yaml` checks whether `${SITE_URL}/stories/<today>.jpg` already exists and stops unless the run was started by hand with a `force` input. It covers a timer that fires twice (manual restart, catch-up after downtime on a day already posted by hand).
6. **Documentation**: update the "Daily Instagram story" section of `AGENTS.md`: the trigger, where the token lives, how to check the timer. Delete the line about GitHub disabling scheduled workflows after 60 days: it no longer applies.

## Verification

- `systemd-analyze calendar '*-*-* 07:00:00 UTC'` gives the expected next time.
- Run the service by hand once (`systemctl start story-trigger.service`) with `dry_run`: temporarily pass `{"ref":"main","inputs":{"dry_run":"true"}}`, or test the script with an environment variable for it. Check that a `workflow_dispatch` run appears (`gh run list --workflow=story.yaml`) and succeeds.
- The next morning: a run started around 07:00 UTC, the story on Instagram, and `journalctl -u story-trigger` showing the 204.
- With a wrong token: the script retries, fails, and `systemctl status story-trigger` shows the failure.

## Later

- An alert when the trigger fails (an email from systemd `OnFailure=`, or a ping to a monitoring service), since a silent failure is what started this plan.
