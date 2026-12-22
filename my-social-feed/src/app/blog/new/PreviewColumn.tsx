"use client";
import React from "react";
import dynamic from "next/dynamic";
import { Panel } from "@/components/softtouch/Panel";
import { Surface } from "@/components/softtouch/Surface";
import { sanitizeHtml } from "@/lib/sanitizeHtml";

const SeoToolkit = dynamic(() => import("@/components/SeoToolkit"), { ssr: false });

type Props = {
  showPreview: boolean;
  title: string;
  seoTitle: string;
  seoDescription: string;
  slug: string;
  contentHtml: string;
  plainText: string;
  featuredImage: string;
  tags: string;
  targetKeyword: string;
  onTargetKeywordChange: (v: string) => void;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  monetized: boolean;
  adPlacement: string;
};

function currentHost(): string {
  return typeof window !== "undefined" ? window.location.host : "localhost:3000";
}

const LINK_CARD_PREVIEW_CHARS = 100;

export default function PreviewColumn({
  showPreview, title, seoTitle, seoDescription, slug, contentHtml, plainText,
  featuredImage, tags, targetKeyword, onTargetKeywordChange,
  ogTitle, ogDescription, ogImage, monetized, adPlacement,
}: Props) {
  const showAds = monetized && adPlacement !== "none";

  return (
    <div className="rs-stack rs-blog-preview">
      {showPreview && (
        <Panel data-testid="live-preview" className="rs-blog-card rs-stack">
          <h3>Live Preview</h3>

          {/* Link card preview */}
          <Surface surfaceRole="well" data-testid="link-card-preview" className="rs-inset rs-blog-link-card">
            {featuredImage && <img src={featuredImage} alt="" />}
            <div className="rs-small keep-case">{currentHost()}/blog/{slug}</div>
            <div className="rs-preview-title">{seoTitle || title ? <span className="keep-case">{seoTitle || title}</span> : "Untitled"}</div>
            <div className="rs-small">
              {seoDescription || plainText.slice(0, LINK_CARD_PREVIEW_CHARS) ? <span className="keep-case">{seoDescription || plainText.slice(0, LINK_CARD_PREVIEW_CHARS)}</span> : "No description"}
            </div>
          </Surface>

          {/* Content preview with ads */}
          <div className="rs-blog-preview-scroll">
            {showAds && <div className="rs-blog-ad">[Header Ad]</div>}
            {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml - DOMPurify-sanitised (sanitizeHtml) */}
            <div className={contentHtml ? "rs-blog-prose keep-case" : "rs-blog-prose"} dangerouslySetInnerHTML={{ __html: contentHtml ? sanitizeHtml(contentHtml) : "<p>Start writing to see preview...</p>" }} />
            {showAds && <div className="rs-blog-ad">[Footer Ad]</div>}
          </div>
        </Panel>
      )}

      <Panel className="rs-blog-card rs-blog-analysis">
        <SeoToolkit
          title={title}
          contentHtml={contentHtml}
          seoTitle={seoTitle}
          seoDescription={seoDescription}
          slug={slug}
          tags={tags}
          targetKeyword={targetKeyword}
          onTargetKeywordChange={onTargetKeywordChange}
          ogTitle={ogTitle}
          ogDescription={ogDescription}
          ogImage={ogImage}
          featuredImage={featuredImage}
        />
      </Panel>
    </div>
  );
}
