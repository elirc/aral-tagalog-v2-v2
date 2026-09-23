# 05: Refresh-token families and the two-tab logout

## Date / commit(s)

- 2026-07-22 · `15ed5f0`: refresh-token families with reuse detection, plus a logout endpoint.
- 2026-08-14 · `d1f8cf2`: "refresh-race logout regression". Adds a 60-second grace window that
  returns 409, and the claim-loser branch stops revoking.
- 2026-09-07 · `f33a670`: refresh and logout run in one transaction under a row lock, and the
  database integration tests close the untested path.

## What happened

Access tokens last 15 minutes. Refresh tokens last 30 days and are stored only as SHA-256
hashes. `15ed5f0` added the standard hardening: each refresh token belongs to a **family**.
Refreshing rotates it (the old row gets `rotated_at` and stays as a tombstone). Presenting a
tombstoned token again means someone holds a copy they shouldn't, so the whole family is deleted,
which kills the thief's session and the victim's alike. That's reuse detection, and it's what
the OAuth security guidance recommends.

It shipped a regression, which the August session record reports in its own words: *"regression I
introduced"*. Benign races are routine. Two browser tabs share one stored refresh token. Their
access tokens expire together, both refresh, one wins, and the loser presents a token that was
rotated milliseconds ago. The mobile app had three sync triggers (launch, debounce, foreground)
that could do the same thing. To the server, a lost race looks exactly like theft. It revoked the
family, and the user was silently logged out of a healthy session. Four separate reviewers found
it independently.

A second bug rode along. The race loser's family `DELETE` could land *after* the winner's
`INSERT` of the next token, leaving a live token in a family that was meant to be revoked. That's
the exact opposite of the property the feature existed to provide.

## The junior move

Two options, both reasonable on the surface:

1. **Turn reuse detection off** ("it's logging people out"). That removes a real security
   control to fix a UX bug.
2. **Keep it strict and fix the clients** so they never double-refresh. That's correct in
   principle, but it means fixing cross-tab coordination in every browser (entry 08). Until that
   lands everywhere, users keep getting logged out, and you're now depending on client
   correctness for a server-side security property.

## The senior move

Model the benign case in the protocol, then shrink it until it's too small to be useful to an
attacker.

- **A grace window.** Replaying a token rotated within `REFRESH_REUSE_GRACE_MS` (default 60 s,
  env-tunable, validated between 0 and 300,000 in `env.ts`) returns **409** and revokes nothing.
  After the window, it still revokes the family. The doc comment gives the sizing argument:
  *"long enough for a slow mobile round trip, far shorter than the 30-day token lifetime a real
  attacker would be working within."*
- **Choose the status code by what clients already do with it.** Both clients treat 401 on refresh
  as "session dead, show the login prompt". Any other error is treated as transient and retried.
  Returning 409 routes the loser into the retry path *with no client change*. That's a protocol
  decision made by reading the consumers, not by picking the "most correct" HTTP semantics in
  isolation.
- **The race loser never revokes.** Losing the atomic claim means someone rotated this token just
  now, which by definition is the benign case. Removing that `DELETE` also removed the
  delete-after-insert race.
- **Check reuse before expiry.** Before, an expired tombstone got a plain 401 and the leak went
  unnoticed. Now replaying any rotated token outside the window revokes.

Then, in `f33a670`, the fix got structural. The whole refresh became one transaction that takes
`SELECT … FOR NO KEY UPDATE` on the *user* row, and logout takes the same lock. Refresh and logout
on the same account now serialize, so a replacement INSERT can't resurrect a family a concurrent
logout just deleted. The comment says so: *"A revoked family cannot be resurrected by a
replacement INSERT racing the logout DELETE."* The rotation mark and the new token also commit
together, so a failed insert leaves the old token usable instead of stranding the session.

Note the security reasoning for the window. If an attacker uses a stolen token *first*, they win
the rotation. The legitimate client's replay within 60 s gets a 409 and retries later with the
same old token, now outside the window, and the family is revoked. Detection is delayed, not lost.

## Evidence

- `apps/api/src/routes/auth.ts`: `REFRESH_REUSE_GRACE_MS` and its comment; the `/auth/refresh`
  handler (the `.for("no key update")` lock, the `row.rotatedAt` branch returning 409 inside the
  window, reuse checked before `expiresAt`); `/auth/logout` taking the same lock.
- `apps/api/src/env.ts`: `refreshReuseGraceMs` bounds.
- `apps/api/src/auth.integration.test.ts`: "allows one concurrent refresh without revoking the
  winning session", "does not resurrect a token family when logout races refresh", "revokes the
  current token after an old token is replayed beyond the grace window", "rolls rotation back when
  the replacement token cannot be inserted".
- `scripts/smoke.mjs`: rotate, replay the old token and get 409, the new token still works,
  logout, refresh gets 401.
- `docs/OPUS-DOC.md` §1.2: the regression write-up, including its **⚠ REVIEW** flag that the
  post-grace path was untested. The integration test above is what later closed that flag.
- `git show d1f8cf2 -- apps/api/src/routes/auth.ts`: the before and after of the claim-loser
  branch.

## What it cost / what would prove it wrong

**Cost.** For 60 seconds after each rotation, a replayed token isn't treated as theft. There's
an extra status code in the protocol that every future client must handle as "transient". A row
lock on `users` serializes all auth writes for one account (fine at this scale). And there were
23 days between the regression landing (`15ed5f0`, 22 July) and its fix (`d1f8cf2`, 14 August).

**What would prove it wrong:**
- Users reporting spontaneous logouts after `d1f8cf2`. That would mean some benign race takes
  longer than 60 s (a device waking from sleep mid-request, say) and the window is too short.
  Count family revocations per day. A healthy system with no attacks should see almost none.
- A rising rate of 409s. That would mean clients are still double-refreshing heavily, and the
  server is absorbing a client bug that should be fixed at source (entry 08 is that fix).
- Any real token-theft incident where detection took longer than the window predicts.

## Transferable principle

A security control that can't tell an attack from a routine race will be turned off by the first
person it annoys. Model the benign concurrency explicitly, size the tolerance against the
attacker's real window, and pick error codes by what existing clients already do with them.

## Interview angle

This is a strong "a time I shipped a regression" story. "I added refresh-token reuse detection,
and it logged out anyone with two tabs open, because a lost refresh race looks exactly like
theft. The fix was a 60-second grace window returning 409, chosen because our clients already
retried non-401 errors, so no client release was needed. Later we serialized refresh and logout
with a row lock to close a resurrection race. The lesson I took: a security feature has to model
the benign concurrency, or someone will disable it." Interviewers will probe the 60 seconds. Have
the sizing argument ready.
