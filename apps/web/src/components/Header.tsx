"use client";

import { useClock } from "@/lib/use-clock";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { displayStreak, levelForXp, localDayKey, MAX_HEARTS, regenerate } from "@aral/core";
import { deviceTz, useProgress } from "@/lib/progress";
import { ThemeToggle } from "./ThemeToggle";

const NAV = [
  { href: "/", label: "Learn", icon: "◉" },
  { href: "/words", label: "Phrasebook", icon: "☷" },
  { href: "/stats", label: "Your stats", icon: "↗" },
];

/**
 * Site header. It renders the same boxes before progress has loaded (stats
 * and auth as fixed-size placeholders) so nothing shifts on hydration.
 * `hideAuth` is for the login/register pages, which still need the logo and
 * nav as a way back.
 */
export function Header({ hideAuth = false }: { hideAuth?: boolean }) {
  const pathname = usePathname();
  const clockNow = useClock();
  const { progress, user, logout, ready, pendingCount, needsRelogin, syncStatus, syncNow, storageError, rejectedCount } = useProgress();

  const now = clockNow;
  const hearts = regenerate(progress.hearts, now).hearts;
  const streak = displayStreak(progress.streak, localDayKey(now, deviceTz()));
  const level = levelForXp(progress.xpTotal);

  return (
    <header className="header">
      <div className="header-inner">
        <Link href="/" className="logo">Aral</Link>
        {ready ? (
          <div className="stats">
            <Link href="/stats" className="level-link" title="view your stats">
              <span className="level-chip">Lv {level}</span>
            </Link>
            <Link href="/stats" className="stats-link" title="view your stats">
              <span role="img" aria-label={`${streak}-day streak`}>🔥 {streak}</span>
              <span className="xp-stat" role="img" aria-label={`${progress.xpTotal} XP`}>⚡ {progress.xpTotal}</span>
            </Link>
            <span className="hearts" role="img" aria-label={`${hearts} of ${MAX_HEARTS} hearts`}>
              ❤️ {hearts}/{MAX_HEARTS}
            </span>
          </div>
        ) : (
          // same footprint as the real chips; nothing to announce yet
          <div className="stats placeholder" aria-hidden />
        )}
        <ThemeToggle />
        {hideAuth ? null : !ready ? (
          <span className="btn btn-ghost auth-placeholder" aria-hidden>Log in</span>
        ) : user && needsRelogin ? (
          <Link href="/login" className="btn btn-ghost danger-text">
            Session expired — log in
          </Link>
        ) : user ? (
          <>
            {pendingCount > 0 && (
              <span className="pending-chip" title={`${pendingCount} change${pendingCount > 1 ? "s" : ""} waiting to sync`}>
                <span aria-hidden>⟳ {pendingCount}</span>
                <span className="sr-only">{pendingCount} change{pendingCount > 1 ? "s" : ""} waiting to sync</span>
              </span>
            )}
            <button className="btn btn-ghost" onClick={logout}>Log out</button>
          </>
        ) : (
          <Link href="/login" className="btn btn-ghost">Log in</Link>
        )}
      </div>
      <nav className="primary-nav" aria-label="Main navigation">
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}>
            <span aria-hidden="true">{item.icon}</span> {item.label}
          </Link>
        ))}
      </nav>
      {storageError && (
        <p className="save-notice" role="alert">
          Browser storage is unavailable. Keep this tab open until your progress syncs to your account.
          {!user && <> <Link href="/login">Log in to save your progress.</Link></>}
        </p>
      )}
      {user && needsRelogin ? (
        <p className="save-notice" role="status">
          Your session expired. Log in to sync your saved progress.
        </p>
      ) : user && syncStatus === "throttled" ? (
        // no Retry button here: pressing it would only hit the rate limit again;
        // sync resumes on its own once the server's Retry-After has passed
        <p className="save-notice" role="status">
          Sync paused for a moment — retrying automatically.
        </p>
      ) : user && syncStatus === "error" ? (
        <p className="save-notice" role="status">
          {storageError ? "Progress has not synced." : "Progress is saved on this device. Sync will retry automatically."}
          {" "}<button className="btn btn-ghost" onClick={() => void syncNow()}>Retry sync</button>
        </p>
      ) : null}
      {rejectedCount > 0 && (
        <p className="save-notice" role="alert">
          {rejectedCount} saved change{rejectedCount === 1 ? "" : "s"} could not be accepted. Your progress now reflects the server record.
        </p>
      )}
    </header>
  );
}
