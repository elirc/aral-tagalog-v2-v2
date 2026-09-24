import { Skeleton, SkeletonShapes, SkeletonTiles } from "@/components/Skeleton";
import styles from "@/app/skeleton.module.css";

export default function StatsLoading() {
  return (
    <>
      <Skeleton label="Loading your stats" shapes={["header", "title", "sub"]} />
      <div className={styles.pageRest}>
        <SkeletonTiles />
        <SkeletonShapes shapes={["bar", "card", "card"]} />
      </div>
    </>
  );
}
