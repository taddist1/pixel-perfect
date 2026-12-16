<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Public opportunity totals, city lists, weekly listings and guest alerts use shared openJobsQueryOptions; count only unfilled jobs within each view's filters, refresh periodically, and never display request failures or loading as zero. Successful job creation, closure, reopening and deletion invalidate the jobs query family; owner history and delivered notifications retain closed records.

- Educational videos are stored as validated YouTube IDs and URLs in `educational_videos`; public reads only published rows, while database policies restrict management to admins, because media stays on YouTube and permissions must remain server-enforced.
- Notifications are trigger rows; `flushPush` sends Web Push only to validated browser-provider HTTPS endpoints without redirects, because the Worker has no background jobs.
- Mark visible brand text with both `translate="no"` and `notranslate`, protecting only the name in mixed text so surrounding copy remains translatable.
- Keep the shared language switch in a dedicated fixed top toolbar with matching space reserved by the root layout, so it never overlaps page navigation.
- Render bell notification menus with the shared collision-aware Popover in a portal, so both guest and account menus remain inside the viewport.
- External AI assistants connect via the MCP server in `src/lib/mcp/` (OAuth, tools query as the caller), because user data must stay behind RLS.
- Agent article tools validate the caller's admin role and write through the caller-scoped client: drafts stay unpublished, while the publishing tool reserves a row per title before writing with the platform AI, so retries never publish a title twice and RLS stays intact; scheduling remains external.
- Browser-local article tools are registered in the owning admin screen via useWebMCP and shared fail-open telemetry; they only read visible drafts or open previews, so remote tools and publication remain separate.
- City lists come from the admin-managed `cities` table via `useCities()` (falls back to `constants.ts`), so admins can edit cities without code changes; admin notification triggers respect toggles in `site_settings`.
- Phone accounts authenticate as synthetic email `212<9digits>@phone.kahwaty.online` with a password (no SMS OTP, per user's choice); don't switch these to Supabase phone provider — it stays disabled.
- Email password recovery returns to the public `/reset-password` route; only a validated recovery session enables its form, and successful resets sign out before ordinary login, keeping recovery separate from account navigation.
- Account password changes use the shared ChangePassword dialog and authenticated updateUser with current_password; keep recovery separate so ordinary changes verify the existing password without changing login identity.
- Analytics page views are router-owned with automatic initial views disabled and consecutive duplicate paths suppressed; only public site hosts load the tag, so preview activity does not pollute production reports. Keep GA4 enhanced browser-history page views disabled to avoid a second navigation source.
- Registration success branches initialize shared analytics and emit sign_up with the selected method before navigation; exclude errors and duplicate-account placeholder identities to avoid counting failed registrations.
- AI educational videos live in `ai_videos` as ordered 10s scene clips in the private `ai-videos` bucket, generated one step per admin-page call to `advanceAiVideo` and played back-to-back, because the Worker has no background jobs or ffmpeg to stitch clips.
- Generate AI clips with the typed Gateway SDK using reference-to-video input from the previous stored clip and an optional shared image stored on the first scene; preserve a common continuity prompt, because independent text-only clips drift in identity, setting and voice. Do not use extend outputs as new playlist clips, as they may include previous footage; exact endpoint frames and separate audio references are not supported by the current Omni contract.
- Require explicit generation confirmation and per-page in-memory consent before advancing AI jobs, because opening the admin page must not trigger paid clips automatically.
- Derive new AI video durations from narration using the shared twenty-word-per-ten-second estimator, reject oversized scripts before prompt generation, and store duration from actual scene count; this keeps preview estimates and server enforcement aligned without truncating narration.
- ClipPlayer serves public clips after publication checks and admin AI previews after per-request bearer/admin checks; never expose reusable storage links.
- Render draft article bodies and admin previews through shared ArticleContent using react-markdown without raw HTML; permit image data URLs only on image sources, because encoded illustrations must render without enabling executable content.
- Signup alerts use authenticated server code and a fixed owner template; only the caller's fresh account can trigger its deduped email, after confirmation when needed.
- Profile avatars use browser-side image resizing and caller-scoped storage/profile writes in profile-avatar; persist the path before preview success and block form saves during upload, so camera photos fit storage limits and survive reload without overwriting pending uploads.
- Public seeker avatars use bounded ID batches and owner-prefixed paths; the media route rechecks public visibility before streaming.
- Profile followup centralizes manual WhatsApp links for admin reminders and account registration support; no automatic sends.
- Admin registration server functions verify the caller's admin role before using the privileged client; raw profile rows are readable only by their owner or an admin.
- Public listings read `public_seekers`, which exposes numbers only for distributors; other numbers come one at a time from the `reveal_seeker_phone` database function, which owns the daily cap, so no client or server path can bulk-read them.
- Guest quote saves first claim a slot through `claim_quote_request_slot`, which owns the per-number and per-connection limits atomically; only a hashed address is kept, briefly.
- Public media routes recheck publication on every request and stream with no-store; never expose reusable storage links.
- Distributor details and owner-prefixed product photos live on the profile; photos show only via the rechecking media route.
- Guest quotes save privately before WhatsApp; recipients read them. Old table stays retired.
