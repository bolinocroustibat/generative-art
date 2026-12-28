# Report the daily story's result to Gatus

Status: todo

## Context

The daily story is started at 07:00 UTC by a systemd timer on the web host (infrastructure repository, `websites` role). The timer's job pushes to a Gatus external endpoint after it runs (`systemd_timer` role: `success=true` when the `workflow_dispatch` call returned 204, `success=false` through `notify-failure@`). Green there only means that GitHub accepted the call: a workflow that fails afterwards (SSH to the host refused, a render that breaks, the Instagram API) leaves Gatus green.

The workflow itself can push its result to Gatus. With a 25 h heartbeat, that one endpoint also covers everything upstream: if the timer does not fire or the call fails, no result arrives and Gatus alerts about an hour after the usual time. The host's push then adds only an alert an hour earlier, so it goes: one endpoint, fed by the workflow.

## Approach

Infrastructure repository first, so that the endpoint exists before the workflow pushes to it.

1. **Gatus endpoint** (`gatus` role): a list of external endpoints that are not systemd timers, `gatus__external_endpoints` (name, group, heartbeat), with their tokens in the role's encrypted secrets. `config.yaml.j2` renders them next to the timers' endpoints. One entry: name `instagram-story`, group `github-actions` (key `github-actions_instagram-story`), heartbeat 25 h, Discord alert at the first failure (`failure-threshold: 1`, `success-threshold: 1`), and an alert `description` that says where to look, since a missing result can come from either side: "No result or failed run: see the run linked in the error, else the Actions tab, else the timer on the web host (journalctl -u generative-art-workflow-dispatch)". Deploy Gatus.
2. **GitHub settings** of this repository: secret `GATUS_TOKEN` (the endpoint's token), variable `GATUS_URL` (Gatus root URL, no trailing slash).
3. **Workflow step**, last in `story.yaml`:

   ```yaml
   - name: Report the result to Gatus
     if: always() && !inputs.dry_run
     env:
       GATUS_TOKEN: ${{ secrets.GATUS_TOKEN }}
       SUCCESS: ${{ job.status == 'success' }}
       RUN_URL: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}
     run: >-
       printf 'Authorization: Bearer %s\n' "$GATUS_TOKEN"
       | curl -fsS -m 10 --retry 3 -o /dev/null -X POST -H @-
       --url-query "success=$SUCCESS" --url-query "error=Story run failed: $RUN_URL"
       "${{ vars.GATUS_URL }}/api/v1/endpoints/github-actions_instagram-story/external"
   ```

   - `always()`: the step runs after a failed step too; `job.status` is then `failure`, so Gatus gets `success=false` with the run's URL in the alert.
   - Dry runs report nothing, so a test cannot hide the state of the real runs. A real manual run reports like the scheduled one.
   - The token goes through stdin, so it shows neither in the logs nor in `ps`.
   - Update the header comment of `story.yaml` and the "Daily Instagram story" section of `AGENTS.md` (Gatus, the secret and the variable).
4. **Remove the host's push** (infrastructure repository): take `generative-art-workflow-dispatch` out of the web host's `systemd_timer__push_tokens`. The role then deletes the job's `.env` file, the service stops pushing (its `ExecStartPost` is only rendered with a token), and the timers' endpoint disappears from the Gatus config. Deploy the `websites` role's `workflow_dispatch` tasks and Gatus, and note it in `HOSTS-LOG.md`.

Steps 1 to 3 can go in before step 4: for a day or two both endpoints report, which does no harm.

## Verification

- Before step 3: push `success=true` once by hand with the token (the same `curl` from a shell) and check that `instagram-story` turns green in the Gatus dashboard.
- After step 3: the next morning's run ends with "Report the result to Gatus" succeeding, and the endpoint shows a result at about 07:02 UTC.
- Failure path, once: push `success=false` by hand and check that the Discord alert arrives with the description, then push `success=true` to clear it.
- After step 4: the old `generative-art-workflow-dispatch` endpoint (grouped under the web host) is gone from the dashboard, `/etc/systemd-timer/generative-art-workflow-dispatch.service.env` no longer exists, and the next run still starts at 07:00 (`gh run list --workflow=story.yaml`).

## Known limits

- The runner must reach the Gatus host. If the ipset blocklist of that host refuses a runner's address (rare, as for SSH to the web host), the push fails and the heartbeat alerts about an hour later.
- A run that GitHub never starts, or a runner that dies before the last step, also shows as "no result" rather than as a failure.
