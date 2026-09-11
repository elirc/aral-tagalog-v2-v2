import styles from "@/app/skeleton.module.css";

type Shape = "header" | "title" | "sub" | "hero" | "row" | "card" | "input" | "bar" | "exercise";

/**
 * Presentational placeholder for route loading states. One polite status per
 * skeleton (not per block) so a screen reader hears a single announcement;
 * the shapes themselves are hidden from assistive technology.
 */
export function Skeleton({ label, shapes }: { label: string; shapes: Shape[] }) {
  return (
    <div className={styles.page} role="status" aria-live="polite" aria-busy="true">
      <span className={styles.srOnly}>{label}</span>
      <div aria-hidden="true">
        {shapes.map((shape, index) => <div key={index} className={`${styles.block} ${styles[shape]}`} />)}
      </div>
    </div>
  );
}

/** Two-column stat tiles, used by the stats route. */
export function SkeletonTiles({ count = 4 }: { count?: number }) {
  return (
    <div className={styles.tiles} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => <div key={index} className={`${styles.block} ${styles.tile}`} />)}
    </div>
  );
}
