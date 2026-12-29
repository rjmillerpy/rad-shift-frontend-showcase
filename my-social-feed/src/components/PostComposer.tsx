"use client";

import Link from "next/link";
import { useId, useState } from "react";
import styles from "./BlackpillControls.module.css";
import api from "@/lib/api";
import type { Post } from "@/types/post";
import FileUploader, { type UploadFile, getFileCategory } from "./FileUploader";
import { Well } from "./softtouch/Well";
import { Surface } from "./softtouch/Surface";
import { Icon } from "./softtouch/Icon";
import SocialButton from "./social/SocialButton";
import SocialCheckbox from "./social/SocialCheckbox";
import { QuotedBrief } from "./feedMode/BriefText";

type PostComposerProps = {
  token: string;
  quotePreview: Post | null;
  onClearQuote: () => void;
  onPostCreated: () => void;
  quotePostId: number | null;
};

function addAttachments(data: FormData, files: UploadFile[]) {
  const images: File[] = [];
  const documents: File[] = [];
  let video: File | null = null;
  let audio: File | null = null;

  for (const { file, error } of files) {
    if (error) continue;
    const parts = file.name.split(".");
    const extension = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
    const category = getFileCategory(extension);

    if (category === "image") images.push(file);
    else if (category === "video" && !video) video = file;
    else if (category === "audio" && !audio) audio = file;
    else documents.push(file);
  }

  if (images.length === 1) data.append("image", images[0]);
  else images.forEach((image) => data.append("images", image));

  if (video) data.append("video", video);
  if (audio) data.append("audio", audio);
  documents.forEach((document) => data.append("documents", document));
}

export default function PostComposer({
  quotePreview, onClearQuote, onPostCreated, quotePostId,
}: PostComposerProps) {
  const [newPost, setNewPost] = useState("");
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [showMetadata, setShowMetadata] = useState(false);
  const [tags, setTags] = useState("");
  const [taggedUsers, setTaggedUsers] = useState("");
  const [location, setLocation] = useState("");
  const [contentWarning, setContentWarning] = useState("");
  const [madeWithAi, setMadeWithAi] = useState(false);
  const [blackpill, setBlackpill] = useState(false);
  const blackpillHintId = useId();
  const [busy, setBusy] = useState<"post" | "draft" | null>(null);
  const [error, setError] = useState("");

  async function submitPost(isDraft: boolean) {
    if (!newPost.trim() || busy) return;

    const data = new FormData();
    data.append("text", newPost);
    addAttachments(data, uploadFiles);
    data.append("post_metadata", JSON.stringify({
      tags,
      tagged_users: taggedUsers.split(",").map((user) => user.trim()).filter(Boolean),
      location,
    }));
    data.append("is_draft", String(isDraft));
    if (contentWarning.trim()) data.append("content_warning", contentWarning.trim());
    if (madeWithAi) data.append("ai_generated", "true");
    if (blackpill) data.append("blackpill", "true");
    if (quotePostId !== null) data.append("parent_post_id", String(quotePostId));

    setBusy(isDraft ? "draft" : "post");
    setError("");

    try {
      await api.post("/posts/add", data, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setNewPost("");
      setUploadFiles([]);
      setTags("");
      setTaggedUsers("");
      setLocation("");
      setContentWarning("");
      setMadeWithAi(false);
      setBlackpill(false);
      setShowMetadata(false);
      onClearQuote();

      if (isDraft) alert("Draft saved");
      else onPostCreated();
    } catch (cause) {
      console.error("Error adding post:", cause);
      setError(isDraft
        ? "Couldn’t save your draft. Please try again."
        : "Couldn’t publish your post. Your text and files are still here.");
    } finally {
      setBusy(null);
    }
  }


  return (
    <form
      className="rs-compose"
      onSubmit={(event) => event.preventDefault()}
      encType="multipart/form-data"
    >
      <div className="rs-compose-fields">
        <Well
          as="textarea"
          className="rs-new-post"
          aria-label="Write a post..."
          placeholder="Write a post..."
          rows={5}
          value={newPost}
          onChange={(event) => setNewPost(event.target.value)}
          disabled={Boolean(busy)}
        />

        {quotePreview && (
          <Surface surfaceRole="well" className="rs-inset">
            <strong>Quoting <span className="keep-case">@{quotePreview.username}</span></strong>
            <div className="rs-quote-copy">
              <QuotedBrief quoted={quotePreview} limit={200} />
            </div>
            <div className="rs-row">
              <SocialButton treatment="flat" onClick={onClearQuote} disabled={Boolean(busy)}>
                Clear quote
              </SocialButton>
            </div>
          </Surface>
        )}

        <FileUploader files={uploadFiles} onFilesChange={setUploadFiles} disabled={Boolean(busy)} />

        <Well
          type="text"
          label="Content warning"
          placeholder="Content warning (optional, e.g. spoilers)"
          aria-label="Content warning"
          maxLength={100}
          value={contentWarning}
          onChange={(event) => setContentWarning(event.target.value)}
          disabled={Boolean(busy)}
        />

        <SocialCheckbox
          checked={madeWithAi}
          onChange={(event) => setMadeWithAi(event.target.checked)}
          disabled={Boolean(busy)}
        >
          Made with <span className="keep-case">AI</span> (adds an &quot;<span className="keep-case">AI-generated</span>&quot; label)
        </SocialCheckbox>

        <div>
          <SocialCheckbox
            checked={blackpill}
            onChange={(event) => setBlackpill(event.target.checked)}
            disabled={Boolean(busy)}
            aria-describedby={blackpillHintId}
          >
            mark as blackpill
          </SocialCheckbox>
          <p id={blackpillHintId} className={styles.hint}>
            a hopeless take on looks, dating or life. it&apos;ll be hidden from people who haven&apos;t chosen to see it.{" "}
            <Link href="/rules/blackpill">What counts as blackpill</Link>
          </p>
        </div>

        <div className="rs-row">
          <SocialButton
            icon="tag"
            title="Toggle Metadata"
            aria-label="Toggle Metadata"
            pressed={showMetadata}
            aria-expanded={showMetadata}
            onClick={() => setShowMetadata((previous) => !previous)}
          >
            Tags, people and location
          </SocialButton>
        </div>

        {showMetadata && (
          <div className="rs-stack">
            <Well
              type="text"
              label="Tags"
              placeholder="Tags (pipe-separated)"
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              disabled={Boolean(busy)}
            />
            <Well
              type="text"
              label="Tag users"
              placeholder="Tag users (comma-separated usernames)"
              value={taggedUsers}
              onChange={(event) => setTaggedUsers(event.target.value)}
              disabled={Boolean(busy)}
            />
            <Well
              type="text"
              label="Location"
              placeholder="Location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              disabled={Boolean(busy)}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="rs-error"><Icon name="warning" />{error}</p>
        )}
      </div>

      <div className="rs-row rs-compose-footer">
        <SocialButton
          className="rs-main"
          treatment="pill"
          disabled={Boolean(busy)}
          aria-busy={busy === "post"}
          onClick={() => submitPost(false)}
        >
          Post
        </SocialButton>
        <SocialButton
          disabled={Boolean(busy)}
          aria-busy={busy === "draft"}
          onClick={() => submitPost(true)}
        >
          Save Draft
        </SocialButton>
      </div>
    </form>
  );
}
