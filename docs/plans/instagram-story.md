# Daily Instagram story

Status: in progress

## Context

Every day, post one random algorithm as an Instagram story (1080 x 1920, 9:16). The API publishes
stories (`media_type=STORIES`) for professional accounts. It does not take link stickers or
captions, so the text ("Algorithm of the day #N" and the explorer URL) is drawn into the image, and
the clickable link stays in the bio. Instagram downloads the image from a public URL: the job puts
it on the site under `/stories/`.

## Approach (done)

- `scripts/render.ts`: headless rendering shared with `scripts/smoke.ts`.
- `scripts/story.ts`: picks an algorithm whose smoke test passed, renders it at 540 x 960 with a
  device scale factor of 2, adds the band, writes `output/_story/<date>.jpg`.
- `scripts/publish-story.ts`: media container, wait until `FINISHED`, `media_publish`.
- `.github/workflows/story.yaml`: daily cron at 07:00 UTC plus a manual run (`algorithm`, `dry_run`).
- `ci.yaml`: the deploy's rsync excludes `/stories/`.

## Left to do (by hand)

1. Meta for Developers: the "Instagram API" use case with Unified Login (the Instagram Login setup
   is closed to new apps). The app belongs to a business portfolio; the account is an Instagram
   tester. A configuration with `instagram_basic` and `instagram_content_publish` gives a system
   user access token that never expires. The account id comes from
   `GET graph.facebook.com/v27.0/me/assigned_instagram_accounts`.
2. GitHub: secrets `IG_USER_ID` and `IG_ACCESS_TOKEN`, and the variable `SITE_URL` (the site's root
   URL, no trailing slash).
3. Deploy a tag once, so the server's rsync uses the `/stories/` exclude before the first story.
4. Run the workflow by hand with `dry_run`, then without; check the story on the account.
5. Bio: link to the explorer and "one generative algorithm a day in my stories".

## Verification

- `bun scripts/story.ts --algorithm paper --site https://example.org` writes a 1080 x 1920 JPEG.
- Manual workflow run with `dry_run`: artifact, public URL, container `FINISHED`.

## Known limits

- GitHub disables scheduled workflows after 60 days without activity in the repository.
- `START_DATE` in `scripts/story.ts` sets story #1; change it to the day of the first post.
