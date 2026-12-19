import type { Metadata } from "next";
import { Suspense } from "react";
import DesignGallery from "./DesignGallery";

export const metadata: Metadata = {
  title: "Soft Touch · RadShift",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DesignPage() {
  return (
    <Suspense fallback={<main aria-busy="true">Loading Soft Touch…</main>}>
      <DesignGallery />
    </Suspense>
  );
}
