import { Skeleton } from "@/components/Skeleton";

export default function LessonLoading() {
  return <Skeleton label="Loading lesson" shapes={["bar", "title", "exercise", "row"]} />;
}
