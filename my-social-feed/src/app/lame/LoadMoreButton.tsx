"use client";

import SocialButton from "@/components/social/SocialButton";

type LoadMoreButtonProps = {
  loading: boolean;
  onLoadMore: () => void;
};

export default function LoadMoreButton({ loading, onLoadMore }: LoadMoreButtonProps) {
  return (
    <div className="rs-load">
      <SocialButton
        icon={loading ? "loading" : "down"}
        title="Load more"
        aria-label="Load more"
        aria-busy={loading}
        disabled={loading}
        onClick={onLoadMore}
      >
        {loading ? "Loading..." : "Load more"}
      </SocialButton>
    </div>
  );
}
