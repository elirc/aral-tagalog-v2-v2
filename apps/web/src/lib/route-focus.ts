/**
 * Route-change focus policy (WEB-13), pure so it is testable.
 *
 * Announcing the new page is NOT done here: Next's App Router already mounts
 * its own announcer (`next-route-announcer`, an assertive live region that
 * reads `document.title` after each client navigation and skips the first
 * load). A second region would make every navigation speak twice. What Next
 * does not do is move focus, so after a link click focus stays on a link that
 * may no longer exist and the next Tab starts from the top of the document.
 */

/** Move focus to the new page's main region only for a real pathname change after the first render. */
export function shouldMoveFocus(prevPath: string | null, nextPath: string | null): boolean {
  if (prevPath === null || nextPath === null) return false;
  return prevPath !== nextPath;
}
