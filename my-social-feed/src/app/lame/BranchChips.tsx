"use client";

import { Panel } from "@/components/softtouch/Panel";
import SocialButton from "@/components/social/SocialButton";
import FeedState from "@/components/social/FeedState";

export type Branch = { topic: string; via: string; posts: number };

type Props = {
  branches: Branch[];
  onFollow: (topic: string) => void;
};

export default function BranchChips({ branches, onFollow }: Readonly<Props>) {
  if (!branches.length) {
    return (
      <FeedState state="empty" title="No branches yet.">
        <p data-testid="branches-empty">
          Follow a few topics in Bubbles, or react to some posts, and topics next to them show up here.
        </p>
      </FeedState>
    );
  }

  return (
    <ul className="rs-branches">
      {branches.map(({ topic, via, posts }) => (
        <li key={topic}>
          <Panel className="rs-branch rs-row rs-between">
            <div className="rs-grow">
              <strong className="keep-case">#{topic}</strong>
              <span className="rs-small">via <span className="keep-case">#{via}</span> · {posts} posts</span>
            </div>
            <SocialButton
              icon="plus"
              aria-label={`Follow #${topic}`}
              onClick={() => onFollow(topic)}
            >
              Follow
            </SocialButton>
          </Panel>
        </li>
      ))}
    </ul>
  );
}
