/**
 * Keyboard and animation decisions for the lesson player, kept out of the
 * component so they can be tested without a DOM.
 */

/**
 * A key for the hearts counter that changes only when hearts went *down*, so
 * a keyed element replays its "lost" pulse once per loss and never on regen
 * or on the first render.
 */
export function heartsLossKey(prevHearts: number, nextHearts: number, prevKey: number): number {
  return nextHearts < prevHearts ? prevKey + 1 : prevKey;
}

export interface EnterTarget {
  /** lower-case tag name of the focused element, or null for none/body */
  tag: string | null;
  /** its aria-pressed attribute, if any */
  ariaPressed: string | null;
  /** inside the current `.exercise-card` */
  insideCard: boolean;
  /** input, textarea, select or contenteditable */
  isFormField: boolean;
}

export type EnterAction = "check" | "continue" | "native" | "none";

/**
 * What Enter should do in the lesson player.
 *
 * - Form fields keep their own Enter (fill-blank and dialogue inputs submit
 *   through their own handlers).
 * - Feedback phase: Enter continues, unless a button or link has focus — then
 *   the browser activates it (focus is normally on Continue itself).
 * - Answering: Enter on an option that is *already* selected (aria-pressed
 *   true, inside the card) confirms it and checks. The first Enter on an
 *   unselected option still just selects it natively, so a keyboard user can
 *   never submit an answer they did not pick.
 * - Any other button/link: native. Nothing focused: check if an answer is staged.
 */
export function enterAction(target: EnterTarget, phase: "answering" | "feedback", hasAnswer: boolean): EnterAction {
  if (target.isFormField) return "native";
  const interactive = target.tag === "button" || target.tag === "a";
  if (phase === "feedback") return interactive ? "native" : "continue";
  if (interactive) {
    return target.tag === "button" && target.insideCard && target.ariaPressed === "true" && hasAnswer ? "check" : "native";
  }
  return hasAnswer ? "check" : "none";
}

/** Reads an EnterTarget from a keyboard event target (browser only). */
export function describeEnterTarget(el: Element | null): EnterTarget {
  if (!el || el === document.body) return { tag: null, ariaPressed: null, insideCard: false, isFormField: false };
  const tag = el.tagName.toLowerCase();
  return {
    tag,
    ariaPressed: el.getAttribute("aria-pressed"),
    insideCard: el.closest(".exercise-card") !== null,
    isFormField: tag === "input" || tag === "textarea" || tag === "select" || (el as HTMLElement).isContentEditable === true,
  };
}
