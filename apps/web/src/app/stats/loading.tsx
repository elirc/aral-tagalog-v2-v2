import { Skeleton, SkeletonTiles } from "@/components/Skeleton";

export default function StatsLoading() {
  return (
    <>
      <Skeleton label="Loading your stats" shapes={["header", "title", "sub"]} />
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "0 16px" }}>
        <SkeletonTiles />
        <Skeleton label="" shapes={["bar", "card", "card"]} />
      </div>
    </>
  );
}
