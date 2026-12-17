import { Suspense } from "react";
import MessagesApp from "./MessagesApp";

// MessagesApp reads ?to= and ?tab= via useSearchParams, which needs a Suspense boundary.
export default function MessagesPage() {
  return (
    <Suspense>
      <MessagesApp />
    </Suspense>
  );
}
