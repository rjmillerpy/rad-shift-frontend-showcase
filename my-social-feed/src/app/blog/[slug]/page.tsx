"use client";
import React, { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { deleteBlog } from "@/lib/postChanges";
import OwnerActions from "@/components/social/OwnerActions";
import useBlogOwner from "@/components/social/useBlogOwner";
import { useChangeNotice } from "@/components/social/usePostChanges";
import { Panel } from "@/components/softtouch/Panel";
import api from "@/lib/api";
import Link from "next/link";
import ReportButton from "@/components/ReportButton";
import FloatingButtons from "@/components/FloatingButtons";
import { API_URL, DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import { sanitizeHtml } from "@/lib/sanitizeHtml";
import { useReadThrough } from "@/hooks/useReadThrough";

interface BlogPost {
  id: number;
  slug: string;
  title: string;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  content_html: string;
  content_text: string;
  featured_image_url: string | null;
  seo_title: string;
  seo_description: string;
  tags: string[];
  category: string | null;
  monetized: boolean;
  ad_placement: string;
  is_published: boolean;
  published_at: number | null;
  reading_time_minutes: number;
  view_count: number;
  username: string;
  profile_picture_url: string | null;
}

export default function BlogReaderPage() {
  const { slug } = useParams();
  const router = useRouter();
  const { token } = useAuth();
  const owner = useBlogOwner(token);
  const { announce, status } = useChangeNotice();
  const [deleted, setDeleted] = useState(false);
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [readStart] = useState(Date.now());
  const viewRecorded = useRef(false);
  const readEnd = useReadThrough<HTMLDivElement>(Boolean(post), String(slug ?? ""));

  useEffect(() => {
    if (!slug) return;
    let current = true;
    setLoading(true);
    setPost(null);
    setDeleted(false);
    viewRecorded.current = false;

    api.get(`/blog/slug/${encodeURIComponent(String(slug))}`).then(
      (response) => {
        if (current) setPost(response.data.blog_post);
      },
      (reason) => {
        if (current) console.error("Error fetching blog post:", reason);
      },
    ).finally(() => {
      if (current) setLoading(false);
    });

    return () => { current = false; };
  }, [slug]);

  useEffect(() => {
    if (deleted) router.replace("/blog");
  }, [deleted, router]);

  // Inject OG meta tags
  useEffect(() => {
    if (!post) return;
    const ogTags = [
      { property: "og:title", content: post.og_title || post.title },
      { property: "og:description", content: post.og_description || post.seo_description },
      { property: "og:image", content: post.og_image || post.featured_image_url || "" },
      { property: "og:type", content: "article" },
      { property: "og:url", content: window.location.href },
      { name: "twitter:card", content: post.og_image || post.featured_image_url ? "summary_large_image" : "summary" },
      { name: "twitter:title", content: post.og_title || post.title },
      { name: "twitter:description", content: post.og_description || post.seo_description },
      { name: "twitter:image", content: post.og_image || post.featured_image_url || "" },
    ];

    const elements: HTMLMetaElement[] = [];
    ogTags.forEach((tag) => {
      if (!tag.content) return;
      const meta = document.createElement("meta");
      if (tag.property) meta.setAttribute("property", tag.property);
      if (tag.name) meta.setAttribute("name", tag.name);
      meta.setAttribute("content", tag.content);
      document.head.appendChild(meta);
      elements.push(meta);
    });

    // Set page title
    document.title = post.seo_title || post.title;

    return () => { elements.forEach((el) => el.remove()); };
  }, [post]);

  // Track view + read time on unmount
  useEffect(() => {
    return () => {
      if (post && !viewRecorded.current) {
        viewRecorded.current = true;
        const readTime = Math.round((Date.now() - readStart) / 1000);
        // sendBeacon is fire-and-forget and reliable during pagehide; fall
        // back to a regular POST when it isn't available (older Safari).
        const beaconSent = navigator.sendBeacon?.(
          `${API_URL}/blog/${post.id}/view`,
          JSON.stringify({ read_time_seconds: readTime })
        );
        if (!beaconSent) {
          api.post(`/blog/${post.id}/view`, { read_time_seconds: readTime })
            .catch((e) => { console.error("Failed to record blog view:", e); });
        }
      }
    };
  }, [post]);

  if (deleted) return <main className="rs-page">{status}</main>;
  if (loading) return <div className="rs-page rs-load">Loading...</div>;
  if (!post) return <div className="rs-page rs-load">Post not found.</div>;

  // Inject inline ads for monetized posts.
  // "minimal" placement means header + footer only, no inline ads — use a
  // sentinel larger than any realistic paragraph count so the modulo check
  // never fires, rather than special-casing the loop.
  const AD_INTERVAL_MINIMAL = 999;
  const AD_INTERVAL_STANDARD = 3;
  const renderContent = () => {
    if (!post.monetized || post.ad_placement === "none") {
      return <div data-testid="blog-body" className="keep-case" dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content_html) }} />;
    }

    const paragraphs = post.content_html.split("</p>");
    const adInterval = post.ad_placement === "minimal" ? AD_INTERVAL_MINIMAL : AD_INTERVAL_STANDARD;
    const parts: string[] = [];

    paragraphs.forEach((p, i) => {
      if (!p.trim()) return;
      parts.push(p + "</p>");
      if (i > 0 && i % adInterval === 0 && i < paragraphs.length - 1) {
        parts.push(`<div class="blog-ad" data-testid="inline-ad" style="padding:16px;margin:20px 0;text-align:center;font-size:13px;">
          [Ad Placement — Revenue goes to @${post.username}]
        </div>`);
      }
    });

    return <div data-testid="blog-body" className="keep-case" dangerouslySetInnerHTML={{ __html: sanitizeHtml(parts.join("")) }} />;
  };

  return (
    <div className="rs-blog-page">
      <FloatingButtons hideComposer />

      {/* Header ad for monetized posts */}
      {post.monetized && post.ad_placement !== "none" && (
        <div data-testid="header-ad" className="rs-blog-ad">
          [Ad Placement — Revenue goes to <span className="keep-case">@{post.username}</span>]
        </div>
      )}

      {/* Featured image */}
      {post.featured_image_url && (
        <img className="rs-blog-cover" src={post.featured_image_url} alt={post.title} />
      )}

      <article className="rs-page rs-blog-reader">
        {status}
        <div className="rs-row rs-small">
          <Link href="/blog" className="rs-link">Blog</Link>
          {post.category && <> &gt; <span className="keep-case">{post.category}</span></>}
        </div>

        <h1 className="rs-blog-heading keep-case">{post.title}</h1>

        <div className="rs-blog-byline">
          <img className="rs-avatar" src={proxyIfNeeded(post.profile_picture_url || DEFAULT_AVATAR)} alt="" />
          <div>
            <Link href={`/profile/${post.username}`} className="rs-link keep-case">
              {post.username}
            </Link>
            <div className="rs-small">
              {post.published_at && new Date(post.published_at * 1000).toLocaleDateString()}
              {" · "}
              {post.reading_time_minutes} min read
              {" · "}
              {post.view_count} views
            </div>
          </div>
        </div>

        {token && owner.username && owner.username === post.username && (
          <Panel className="rs-post rs-blog-owner">
            <OwnerActions
              subject="blog post"
              onDelete={async () => {
                await deleteBlog(post.id);
                viewRecorded.current = true;
                announce("Blog post deleted.");
                setDeleted(true);
              }}
            >
              <Link
                className="rs-link"
                href={`/blog/new?edit=${encodeURIComponent(post.slug)}`}
              >
                Edit
              </Link>
            </OwnerActions>
          </Panel>
        )}

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="rs-row rs-small rs-blog-topics">
            {post.tags.map((tag) => <span key={tag} className="keep-case">{tag}</span>)}
          </div>
        )}

        {/* Content */}
        <div className="rs-blog-prose">
          {renderContent()}
        </div>
        <div ref={readEnd} aria-hidden="true" />

        {/* Footer ad */}
        {post.monetized && post.ad_placement !== "none" && (
          <div data-testid="footer-ad" className="rs-blog-ad">
            [Ad Placement — Revenue goes to <span className="keep-case">@{post.username}</span>]
          </div>
        )}

        {/* Author card */}
        <Panel className="rs-blog-card rs-blog-byline rs-blog-author">
          <img className="rs-avatar" src={proxyIfNeeded(post.profile_picture_url || DEFAULT_AVATAR)} alt="" />
          <div>
            <Link href={`/profile/${post.username}`} className="rs-link keep-case">{post.username}</Link>
            <div className="rs-small">
              {post.monetized ? "This post earns revenue through ads and subscription pool." : "Free post — no monetization."}
            </div>
          </div>
        </Panel>

        <p className="rs-blog-report">
          <ReportButton endpoint={`/blog/${post.id}/report`} subject="blog post" />
        </p>
      </article>
    </div>
  );
}
