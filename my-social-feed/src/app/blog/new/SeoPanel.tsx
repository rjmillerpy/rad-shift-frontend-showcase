"use client";
import React, { useId } from "react";
import SocialButton from "@/components/social/SocialButton";
import { Panel } from "@/components/softtouch/Panel";
import { Surface } from "@/components/softtouch/Surface";
import { SEO_TITLE_MAX_CHARS, SEO_DESCRIPTION_MAX_CHARS } from "./constants";

type Props = {
  open: boolean;
  onToggle: () => void;
  title: string;
  seoTitle: string;
  seoDescription: string;
  slug: string;
  onSeoTitleChange: (v: string) => void;
  onSeoDescriptionChange: (v: string) => void;
  onSlugChange: (v: string) => void;
};

export default function SeoPanel({
  open, onToggle, title, seoTitle, seoDescription, slug,
  onSeoTitleChange, onSeoDescriptionChange, onSlugChange,
}: Props) {
  const fieldId = useId();
  const seoTitleForCounter = seoTitle || title;

  return (
    <div className="rs-stack">
      <SocialButton
        className="rs-blog-disclosure"
        data-testid="toggle-seo"
        aria-expanded={open}
        onClick={onToggle}
      >
        {open ? "▼" : "▶"} <span className="keep-case">SEO</span> Settings
      </SocialButton>
      {open && (
        <Panel data-testid="seo-panel" className="rs-blog-card rs-stack">
          <div className="st-field-label">
            <label htmlFor={`${fieldId}-seo-title`}><span className="keep-case">SEO</span> Title</label>
            <Surface surfaceRole="well">
              <input
                id={`${fieldId}-seo-title`}
                data-testid="seo-title"
                className="st-field rs-blog-field"
                type="text"
                value={seoTitle}
                onChange={(e) => onSeoTitleChange(e.target.value)}
                placeholder={title || "Auto-generated from title"}
              />
            </Surface>
            <span className="rs-blog-counter" data-over={seoTitleForCounter.length > SEO_TITLE_MAX_CHARS}>
              {seoTitleForCounter.length}/{SEO_TITLE_MAX_CHARS}
            </span>
          </div>

          <div className="st-field-label">
            <label htmlFor={`${fieldId}-meta-description`}>Meta Description</label>
            <Surface surfaceRole="well">
              <textarea
                id={`${fieldId}-meta-description`}
                data-testid="seo-description"
                className="st-field rs-blog-field"
                value={seoDescription}
                onChange={(e) => onSeoDescriptionChange(e.target.value)}
                placeholder="Auto-generated from content..."
              />
            </Surface>
            <span className="rs-blog-counter" data-over={seoDescription.length > SEO_DESCRIPTION_MAX_CHARS}>
              {seoDescription.length}/{SEO_DESCRIPTION_MAX_CHARS}
            </span>
          </div>

          <div className="st-field-label">
            <label htmlFor={`${fieldId}-url-slug`}><span className="keep-case">URL</span> Slug</label>
            <div className="rs-row">
              <span className="rs-small">/blog/</span>
              <Surface surfaceRole="well" className="rs-grow">
                <input
                  id={`${fieldId}-url-slug`}
                  data-testid="seo-slug"
                  className="st-field rs-blog-field"
                  type="text"
                  value={slug}
                  onChange={(e) => onSlugChange(e.target.value)}
                />
              </Surface>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
