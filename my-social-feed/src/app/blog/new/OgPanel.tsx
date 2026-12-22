"use client";
import React, { useId } from "react";
import SocialButton from "@/components/social/SocialButton";
import { Panel } from "@/components/softtouch/Panel";
import { Surface } from "@/components/softtouch/Surface";
import { OG_TITLE_MAX_CHARS, OG_DESCRIPTION_MAX_CHARS } from "./constants";

type Props = {
  open: boolean;
  onToggle: () => void;
  title: string;
  seoDescription: string;
  featuredImage: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  onOgTitleChange: (v: string) => void;
  onOgDescriptionChange: (v: string) => void;
  onOgImageChange: (v: string) => void;
};

function currentHost(): string {
  return typeof window !== "undefined" ? window.location.host : "localhost";
}

export default function OgPanel({
  open, onToggle, title, seoDescription, featuredImage,
  ogTitle, ogDescription, ogImage,
  onOgTitleChange, onOgDescriptionChange, onOgImageChange,
}: Props) {
  const fieldId = useId();
  const effectiveTitle = ogTitle || title || "Title";
  const effectiveDescription = ogDescription || seoDescription || "Description";
  const effectiveImage = ogImage || featuredImage;
  const host = currentHost();

  return (
    <div className="rs-stack">
      <SocialButton
        className="rs-blog-disclosure"
        data-testid="toggle-og"
        aria-expanded={open}
        onClick={onToggle}
      >
        {open ? "▼" : "▶"} Open Graph (Social Sharing Preview)
      </SocialButton>
      {open && (
        <Panel data-testid="og-panel" className="rs-blog-card rs-stack">
          <p className="rs-small">
            These fields control how your post appears when shared on Twitter, Facebook, LinkedIn, etc.
          </p>

          <div className="st-field-label">
            <label htmlFor={`${fieldId}-og-title`}><span className="keep-case">OG</span> Title</label>
            <Surface surfaceRole="well">
              <input
                id={`${fieldId}-og-title`}
                data-testid="og-title"
                className="st-field rs-blog-field"
                type="text"
                value={ogTitle}
                onChange={(e) => onOgTitleChange(e.target.value)}
                placeholder={title || "Falls back to post title"}
              />
            </Surface>
            <span className="rs-blog-counter" data-over={(ogTitle || title).length > OG_TITLE_MAX_CHARS}>
              {(ogTitle || title).length}/{OG_TITLE_MAX_CHARS}
            </span>
          </div>

          <div className="st-field-label">
            <label htmlFor={`${fieldId}-og-description`}><span className="keep-case">OG</span> Description</label>
            <Surface surfaceRole="well">
              <textarea
                id={`${fieldId}-og-description`}
                data-testid="og-description"
                className="st-field rs-blog-field"
                value={ogDescription}
                onChange={(e) => onOgDescriptionChange(e.target.value)}
                placeholder={seoDescription || "Falls back to SEO description"}
              />
            </Surface>
            <span className="rs-blog-counter" data-over={ogDescription.length > OG_DESCRIPTION_MAX_CHARS}>
              {ogDescription.length}/{OG_DESCRIPTION_MAX_CHARS}
            </span>
          </div>

          <div className="st-field-label">
            <label htmlFor={`${fieldId}-og-image-url`}><span className="keep-case">OG</span> Image <span className="keep-case">URL</span></label>
            <Surface surfaceRole="well">
              <input
                id={`${fieldId}-og-image-url`}
                data-testid="og-image"
                className="st-field rs-blog-field"
                type="text"
                value={ogImage}
                onChange={(e) => onOgImageChange(e.target.value)}
                placeholder={featuredImage || "Falls back to featured image"}
              />
            </Surface>
            <p className="rs-small">Recommended: 1200x630px for best display</p>
          </div>

          <h4>Preview</h4>

          {/* Twitter Card Preview */}
          <div data-testid="og-twitter-preview" className="rs-og-preview rs-og-twitter">
            {effectiveImage && <img src={effectiveImage} alt="" />}
            <div className="rs-og-copy keep-case">
              <div className="rs-og-title">{effectiveTitle}</div>
              <div>{effectiveDescription}</div>
              <div className="rs-og-host">🔗 {host}</div>
            </div>
          </div>

          {/* Facebook Preview */}
          <div data-testid="og-facebook-preview" className="rs-og-preview rs-og-facebook">
            {effectiveImage && <img src={effectiveImage} alt="" />}
            <div className="rs-og-copy keep-case">
              <div className="rs-og-host">{host}</div>
              <div className="rs-og-title">{effectiveTitle}</div>
              <div>{effectiveDescription}</div>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
