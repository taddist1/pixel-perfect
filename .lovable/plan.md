# MCP connection expiry — read-only findings

## 1. Session settings

The available read-only tools do not expose the project's stored Auth configuration values, so the defaults below are not all independently confirmed as the stored values:

| Setting | Finding |
| --- | --- |
| JWT expiry | Supabase default: **3600 seconds (1 hour)**. |
| Session Time-box | **No current session has a hard `not_after` expiry** (232 sessions checked), consistent with Time-box being disabled. The global stored value was not readable. |
| Inactivity timeout | Stored value was not readable; Supabase sessions last indefinitely by default unless a positive timeout is configured. |
| Refresh-token rotation / reuse | Supabase uses one-time rotated refresh tokens; the default reuse interval is **10 seconds**. The stored project values were not readable. |

These are Supabase's documented session behaviors and defaults. [Supabase session documentation](https://supabase.com/docs/guides/auth/sessions) · [JWT configuration](https://supabase.com/docs/guides/local-development/cli/config)

## 2. Refresh tokens for Claude

**Yes, the OAuth capability is enabled.** Public discovery advertises both `refresh_token` and `offline_access`; every registered Claude client includes the `refresh_token` grant, and Claude's recorded authorization requests include `offline_access`. Supabase documents that its OAuth code exchange returns an access token and refresh token. [OAuth flows](https://supabase.com/docs/guides/auth/oauth-server/oauth-flows)

This confirms server support, but not whether Claude reliably stores and uses each newly rotated refresh token.

## 3. Likely cause and recommended setting

The normal one-hour JWT expiry should **not** require reconnecting: Claude should refresh it automatically. The most likely failure is Claude losing a rotated refresh token or retrying an old token outside the reuse window; Supabase can then revoke the whole session.

Recommended configuration:

- Leave **JWT expiry at 3600 seconds**; increasing it only postpones refreshing.
- Keep **Time-box = 0 / disabled** and **Inactivity timeout = 0 / disabled**.
- Keep **refresh-token rotation enabled**.
- Keep the **10-second reuse interval** initially. Raising it to **60 seconds** is only a diagnostic workaround for a refresh race, not a guaranteed fix; Supabase does not recommend changing this default.

If both timeouts are already disabled, there is no server-side setting guaranteed to fix this—the next diagnostic step is Claude's refresh-token handling. No changes are included in this plan.
