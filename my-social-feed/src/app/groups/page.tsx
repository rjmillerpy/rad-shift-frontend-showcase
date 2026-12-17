import { Suspense } from "react";
import GroupsApp from "./GroupsApp";

// GroupsApp reads ?share= via useSearchParams, which needs a Suspense boundary.
export default function GroupsPage() {
  return (
    <Suspense>
      <GroupsApp />
    </Suspense>
  );
}
