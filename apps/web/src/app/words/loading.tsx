import { Skeleton } from "@/components/Skeleton";

export default function WordsLoading() {
  return <Skeleton label="Loading the phrasebook" shapes={["header", "title", "sub", "input", "row", "card", "card", "card", "card", "card"]} />;
}
