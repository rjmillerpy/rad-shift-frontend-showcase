"use client";
import React, { Suspense, useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { updateBlog } from "@/lib/postChanges";
import useBlogOwner from "@/components/social/useBlogOwner";
import SocialButton from "@/components/social/SocialButton";
import { Panel } from "@/components/softtouch/Panel";
import { Surface } from "@/components/softtouch/Surface";
import api from "@/lib/api";
import Link from "next/link";
import FloatingButtons from "@/components/FloatingButtons";
import { useAuth } from "@/hooks/useAuth";
import EditorToolbar from "./EditorToolbar";
import OgPanel from "./OgPanel";
import SeoPanel from "./SeoPanel";
import PreviewColumn from "./PreviewColumn";
import { MonetizationPanel, SocialSharingPanel, SchedulerPanel } from "./PublishingPanels";
import { WORDS_PER_MINUTE } from "./constants";
import { findAiClichesInPost } from "@/components/aiCliches";
import { htmlToPlainText } from "@/components/seoAnalysis";

// axios error shape narrowed to the response.data.detail field the backend uses.
type ApiError = { response?: { data?: { detail?: string } } };
function extractApiErrorDetail(err: unknown): string | null {
  return (err as ApiError)?.response?.data?.detail ?? null;
}

/** Turn a title into a URL slug — same rules as backend so a client-generated
    slug matches what the API produces on save. */
function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 200);
}

type ExistingBlog = {
  id: number;
  username: string;
  slug: string;
  title: string;
  content_html: string;
  featured_image_url: string | null;
  tags: string[];
  category: string | null;
  seo_title: string | null;
  seo_description: string | null;
  og_title: string | null;
  og_description: string | null;
  og_image: string | null;
  monetized: boolean;
  ad_placement: string;
  is_published: boolean;
};

export default function BlogEditorPage() {
  return (
    <Suspense fallback={<p role="status">Loading editor…</p>}>
      <EditorRoute />
    </Suspense>
  );
}

function EditorRoute() {
  const search = useSearchParams();
  const editSlug = search.get("edit");
  const { token } = useAuth();

  if (editSlug === null) return <BlogEditor key="create" />;

  if (!token) {
    return (
      <div className="rs-page">
        <p>Please <Link className="rs-link" href="/login">log in</Link> to edit a blog post.</p>
      </div>
    );
  }

  return <LoadBlog key={editSlug} slug={editSlug} token={token} />;
}

function LoadBlog({ slug, token }: { slug: string; token: string }) {
  const owner = useBlogOwner(token);
  const [post, setPost] = useState<ExistingBlog | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setPost(null);
    setError("");

    if (!slug.trim()) {
      setError("A blog post address is required.");
      return;
    }

    api.get(`/blog/slug/${encodeURIComponent(slug)}`).then(
      (response) => {
        if (!current) return;
        const value = response.data.blog_post as ExistingBlog | undefined;
        if (!value || !Number.isInteger(value.id)) {
          setError("Blog post not found.");
          return;
        }
        setPost(value);
      },
      (reason: unknown) => {
        if (current) setError(extractApiErrorDetail(reason) || "Couldn’t load this blog post.");
      },
    );

    return () => { current = false; };
  }, [slug, token, attempt]);

  if (error) {
    return (
      <main className="rs-page rs-stack">
        <p role="alert" className="rs-error">{error}</p>
        <div className="rs-row">
          <SocialButton onClick={() => setAttempt((previous) => previous + 1)}>
            Try again
          </SocialButton>
          <Link className="rs-link" href="/blog">Back to blog</Link>
        </div>
      </main>
    );
  }

  if (owner.loading || !post) {
    return <main className="rs-page" role="status">Loading blog post…</main>;
  }

  if (!owner.username || owner.username !== post.username) {
    return (
      <main className="rs-page rs-stack">
        <p role="alert">
          {owner.username
            ? "You can only edit your own blog posts."
            : "Couldn’t verify your account. Please try again."}
        </p>
        <Link className="rs-link" href="/blog">Back to blog</Link>
      </main>
    );
  }

  return <BlogEditor key={post.id} initial={post} />;
}

function BlogEditor({ initial }: { initial?: ExistingBlog }) {
  const router = useRouter();
  const { token } = useAuth();

  // Content
  const [title, setTitle] = useState(initial?.title ?? "");
  const [contentHtml, setContentHtml] = useState(initial?.content_html ?? "");
  const [featuredImage, setFeaturedImage] = useState(initial?.featured_image_url ?? "");
  const [tags, setTags] = useState(initial?.tags?.join(", ") ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");

  // SEO
  const [seoTitle, setSeoTitle] = useState(initial?.seo_title ?? "");
  const [seoDescription, setSeoDescription] = useState(initial?.seo_description ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [showSeo, setShowSeo] = useState(false);
  const [targetKeyword, setTargetKeyword] = useState("");

  // Open Graph
  const [ogTitle, setOgTitle] = useState(initial?.og_title ?? "");
  const [ogDescription, setOgDescription] = useState(initial?.og_description ?? "");
  const [ogImage, setOgImage] = useState(initial?.og_image ?? "");
  const [showOg, setShowOg] = useState(false);

  // Monetization
  const [monetized, setMonetized] = useState(initial?.monetized ?? false);
  const [adPlacement, setAdPlacement] = useState(initial?.ad_placement ?? "none");

  // Social sharing
  const [autoShare, setAutoShare] = useState(false);

  // Scheduler
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduleDate, setScheduleDate] = useState("");
  const [scheduleTime, setScheduleTime] = useState("");

  // Preview
  const [showPreview, setShowPreview] = useState(false);

  // Save state
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  // Keep an existing post's address stable while its title changes.
  useEffect(() => {
    if (!initial) setSlug(slugify(title));
  }, [title, initial]);

  // Derived: word/character stats + AI cliché check
  const plainText = useMemo(() => htmlToPlainText(contentHtml), [contentHtml]);
  const wordCount = plainText.split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(wordCount / WORDS_PER_MINUTE));
  const aiClichesFound = useMemo(
    () => findAiClichesInPost(title, contentHtml),
    [title, contentHtml],
  );

  const insertContent = (text: string, wrap: boolean) => {
    setContentHtml((p) => (wrap ? p + `<${text}></${text}>` : p + text));
  };

  const handleSave = async (isDraft: boolean) => {
    if (!token || saving) return;
    setSaved(false);
    if (!title.trim()) { setError("Title is required"); return; }
    if (!contentHtml.trim()) { setError("Content is required"); return; }
    if (!isDraft && aiClichesFound.length > 0) {
      setError(`Cannot publish: ${aiClichesFound.length} AI cliché(s) found. Remove them first: ${aiClichesFound.join(", ")}. Quoting someone? Put it in quotation marks or a blockquote.`);
      return;
    }
    setError("");
    setSaving(true);

    try {
      const fields = {
        title: title.trim(),
        content_html: contentHtml,
        featured_image_url: featuredImage || null,
        seo_title: seoTitle || null,
        seo_description: seoDescription || null,
        tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        category: category || null,
        monetized,
        ad_placement: monetized ? adPlacement : "none",
        og_title: ogTitle || null,
        og_description: ogDescription || null,
        og_image: ogImage || (initial ? null : featuredImage || null),
        is_draft: isDraft,
      };

      if (initial) {
        const result = await updateBlog(initial.id, fields);
        const response = result as unknown as {
          slug?: string;
          blog_post?: { slug?: string };
        };
        const blogSlug = response.blog_post?.slug ?? response.slug ?? initial.slug;
        setSaved(true);
        setSlug(blogSlug);
        if (!isDraft) router.push(`/blog/${encodeURIComponent(blogSlug)}`);
      } else {
        const res = await api.post("/blog/create", fields);
        setSaved(true);
        const blogSlug = res.data.blog_post.slug;
        if (!isDraft) router.push(`/blog/${blogSlug}`);
      }
    } catch (e) {
      setError(
        extractApiErrorDetail(e) ||
        (initial && e instanceof Error ? e.message : "Failed to save"),
      );
    } finally {
      setSaving(false);
    }
  };

  // Share links used by the Social Sharing panel.
  const shareUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/blog/${slug}`;
  const shareLinks = {
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(shareUrl)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`,
  };

  if (!token) return (
    <div className="rs-page">
      <p>Please <a className="rs-link" href="/login">log in</a> to create a blog post.</p>
    </div>
  );

  return (
    <div className="rs-blog-editor">
      <FloatingButtons hideComposer />
      <Panel className="rs-compose rs-blog-workspace">
        <div className="rs-row">
          <Link href="/blog" className="rs-link">&larr; Blog</Link>
        </div>
        <div className="rs-row rs-between">
          <h1 className="rs-blog-heading">{initial ? "Edit Blog Post" : "Create Blog Post"}</h1>
          <SocialButton
            data-testid="toggle-preview"
            aria-expanded={showPreview}
            onClick={() => setShowPreview(!showPreview)}
          >
            {showPreview ? "Hide Preview" : "Show Preview"}
          </SocialButton>
        </div>

        {error && (
          <div data-testid="error-msg" className="rs-error" role="alert">
            {error}
          </div>
        )}

        <div className="rs-blog-columns">
          {/* Editor column */}
          <div className="rs-stack rs-blog-writing">
            <Surface surfaceRole="well">
              <input
                data-testid="blog-title"
                type="text"
                className="st-field rs-blog-field rs-blog-title"
                aria-label="Post title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Post title..."
              />
            </Surface>

            <Surface surfaceRole="well">
              <input
                data-testid="featured-image"
                type="text"
                className="st-field rs-blog-field"
                aria-label="Featured image URL (optional)"
                value={featuredImage}
                onChange={(e) => setFeaturedImage(e.target.value)}
                placeholder="Featured image URL (optional)"
              />
            </Surface>

            {featuredImage && <img src={featuredImage} alt="Featured" className="rs-blog-featured" />}

            <EditorToolbar onInsert={insertContent} />

            <Surface surfaceRole="well">
              <textarea
                data-testid="blog-content"
                className="st-field rs-blog-field rs-blog-content"
                aria-label="Blog content"
                value={contentHtml}
                onChange={(e) => setContentHtml(e.target.value)}
                placeholder="Write your blog post content (HTML supported)..."
              />
            </Surface>
            <div className="rs-row rs-between rs-small">
              <span>{wordCount} words</span>
              <span>{readingTime} min read</span>
            </div>

            {/* Tags & Category */}
            <div className="rs-row rs-blog-tags">
              <Surface surfaceRole="well" className="rs-grow">
                <input
                  data-testid="blog-tags"
                  type="text"
                  className="st-field rs-blog-field rs-grow"
                  aria-label="Tags (comma-separated)"
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="Tags (comma-separated)"
                />
              </Surface>
              <Surface surfaceRole="well" className="rs-grow">
                <input
                  data-testid="blog-category"
                  type="text"
                  className="st-field rs-blog-field rs-grow"
                  aria-label="Category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Category"
                />
              </Surface>
            </div>

            <SeoPanel
              open={showSeo}
              onToggle={() => setShowSeo(!showSeo)}
              title={title}
              seoTitle={seoTitle}
              seoDescription={seoDescription}
              slug={slug}
              onSeoTitleChange={setSeoTitle}
              onSeoDescriptionChange={setSeoDescription}
              onSlugChange={setSlug}
            />

            <OgPanel
              open={showOg}
              onToggle={() => setShowOg(!showOg)}
              title={title}
              seoDescription={seoDescription}
              featuredImage={featuredImage}
              ogTitle={ogTitle}
              ogDescription={ogDescription}
              ogImage={ogImage}
              onOgTitleChange={setOgTitle}
              onOgDescriptionChange={setOgDescription}
              onOgImageChange={setOgImage}
            />

            <MonetizationPanel
              monetized={monetized}
              onMonetizedChange={setMonetized}
              adPlacement={adPlacement}
              onAdPlacementChange={setAdPlacement}
            />

            <SocialSharingPanel
              autoShare={autoShare}
              onAutoShareChange={setAutoShare}
              shareLinks={shareLinks}
            />

            <SchedulerPanel
              scheduleEnabled={scheduleEnabled}
              onScheduleEnabledChange={setScheduleEnabled}
              scheduleDate={scheduleDate}
              onScheduleDateChange={setScheduleDate}
              scheduleTime={scheduleTime}
              onScheduleTimeChange={setScheduleTime}
            />

            {/* Actions */}
            <div className="rs-row rs-blog-actions">
              {!initial?.is_published && (
                <SocialButton
                  data-testid="save-draft"
                  onClick={() => void handleSave(true)}
                  disabled={saving}
                  aria-busy={saving}
                >
                  {saving ? "Saving..." : "Save Draft"}
                </SocialButton>
              )}
              <SocialButton
                data-testid="publish-btn"
                onClick={() => void handleSave(false)}
                disabled={saving}
                aria-busy={saving}
              >
                {initial?.is_published
                  ? saving ? "Saving..." : "Save changes"
                  : saving ? "Publishing..." : scheduleEnabled ? "Schedule" : "Publish"}
              </SocialButton>
              {initial && (
                <Link className="rs-link" href={`/blog/${encodeURIComponent(initial.slug)}`}>
                  Cancel
                </Link>
              )}
            </div>
            {saved && <p role="status" className="rs-small">Saved!</p>}
          </div>

          <PreviewColumn
            showPreview={showPreview}
            title={title}
            seoTitle={seoTitle}
            seoDescription={seoDescription}
            slug={slug}
            contentHtml={contentHtml}
            plainText={plainText}
            featuredImage={featuredImage}
            tags={tags}
            targetKeyword={targetKeyword}
            onTargetKeywordChange={setTargetKeyword}
            ogTitle={ogTitle}
            ogDescription={ogDescription}
            ogImage={ogImage}
            monetized={monetized}
            adPlacement={adPlacement}
          />
        </div>
      </Panel>
    </div>
  );
}
