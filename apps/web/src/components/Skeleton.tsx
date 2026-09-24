import styles from "@/app/skeleton.module.css";

type Shape = "header" | "title" | "sub" | "hero" | "row" | "card" | "input" | "bar" | "exercise";

/**
 * Presentational placeholder for loading states. One polite status per
 * skeleton (not per block) so a screen reader hears a single announcement;
 * the shapes themselves are hidden from assistive technology. `bare` omits
 * the page container for use inside an existing `.container`.
 */
export function Skeleton({ label, shapes, bare = false }: { label: string; shapes: Shape[]; bare?: boolean }) {
  return (
    <div className={bare ? undefined : styles.page} role="status" aria-live="polite" aria-busy="true">
      <span className={styles.srOnly}>{label}</span>
      <SkeletonShapes shapes={shapes} />
    </div>
  );
}

/** More shapes for a page whose status is already announced by one Skeleton — no second (empty) status region. */
export function SkeletonShapes({ shapes }: { shapes: Shape[] }) {
  return (
    <div aria-hidden="true">
      {shapes.map((shape, index) => <div key={index} className={`${styles.block} ${styles[shape]}`} />)}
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
