import { Skeleton } from "@/components/Skeleton";

export default function CourseLoading() {
  return <Skeleton label="Loading your course" shapes={["header", "title", "sub", "hero", "row", "card", "card", "card", "card"]} />;
}
