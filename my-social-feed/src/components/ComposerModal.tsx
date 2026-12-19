"use client";

import Modal from "@/components/Modal";
import PostComposer from "@/components/PostComposer";
import { Panel } from "@/components/softtouch/Panel";
import SocialButton from "@/components/social/SocialButton";
import type { Post } from "@/types/post";

type Props = {
  token: string;
  quotePreview: Post | null;
  quotePostId: number | null;
  onClearQuote: () => void;
  onPostCreated: () => void;
  onClose: () => void;
};

export default function ComposerModal({ onClose, ...composer }: Props) {
  return (
    <Modal
      label="New post"
      onClose={onClose}
      backdropColor="var(--ambient)"
      panelStyle={{}}
    >
      <Panel className="rs-dialog">
        <div className="rs-dialog-head rs-row rs-between">
          <h3>Create Post</h3>
          <SocialButton
            className="rs-icon-only"
            treatment="flat"
            icon="close"
            aria-label="Close composer"
            onClick={onClose}
          />
        </div>
        <PostComposer {...composer} />
      </Panel>
    </Modal>
  );
}
