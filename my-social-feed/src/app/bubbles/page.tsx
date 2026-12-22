"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FloatingButtons from "@/components/FloatingButtons";
import { useAuth } from "@/hooks/useAuth";
import type { Post } from "@/types/post";
import { COOLDOWN_MS, NAV_TRANSITION_MS, POST_PAGE_SIZE } from "./constants";
import type { NavHistoryEntry, TopicDef } from "./types";
import { extractPostCategories } from "./orbit";
import { useBubblesData } from "./useBubblesData";
import { useQuickAction } from "./useQuickAction";
import {
  useBubbleAnimation,
  useCarouselAutoRotate,
  useFocusTimer,
  useAllTopics,
  useViewportDimensions,
} from "./useAnimation";
import SessionGoalPrompt from "./SessionGoalPrompt";
import ContextBar from "./ContextBar";
import { FloatingProfileBubble } from "./ProfileBubble";
import Constellation from "./Constellation";
import OverviewBubble from "./OverviewBubble";
import FabButton from "./FabButton";
import "./bubbles.css";

export default function BubblesFeedPage() {
  const router = useRouter();
  const { token } = useAuth();

  const [selectedTopic, setSelectedTopic] = useState<TopicDef | null>(null);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [postOffset, setPostOffset] = useState(0);
  const [navHistory, setNavHistory] = useState<NavHistoryEntry[]>([]);
  const [transitioning, setTransitioning] = useState(false);
  const [visitedTopics, setVisitedTopics] = useState<Set<string>>(new Set());
  const [visitedPosts, setVisitedPosts] = useState<Set<number>>(new Set());
  const [sessionGoal, setSessionGoal] = useState<string | null>(null);
  const [showGoalPrompt, setShowGoalPrompt] = useState(false);
  const [depthLevel, setDepthLevel] = useState(0);
  const [focusTimerActive, setFocusTimerActive] = useState(false);

  const lastDrillTime = useRef(0);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goalButton = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const overviewScroll = useRef(0);
  const previousTopic = useRef<HTMLButtonElement | null>(null);

  const dimensions = useViewportDimensions();
  const {
    profilePic, bubbleSettings, subcategories, setSubcategories,
    posts, setPosts, loadingPosts, fetchSubcategories, fetchTopicPosts,
    resetPostState,
  } = useBubblesData(token);

  const isZoomed = !!(selectedTopic || selectedPost);
  const allTopicsList = useAllTopics(dimensions, bubbleSettings);
  const { bubbles, profileBubble } = useBubbleAnimation({
    dimensions,
    initialBubbles: allTopicsList,
    isZoomed,
  });
  const { carouselIndex, setCarouselIndex } = useCarouselAutoRotate(posts);
  const { focusTimer, setFocusTimer } = useFocusTimer(focusTimerActive);
  const handleQuickAction = useQuickAction(setPosts);

  useEffect(() => {
    return () => {
      if (transitionTimer.current !== null) {
        clearTimeout(transitionTimer.current);
      }
    };
  }, []);

  const navigate = useCallback((change: () => void) => {
    if (transitionTimer.current !== null) return;

    setTransitioning(true);
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    )?.matches ?? false;

    transitionTimer.current = setTimeout(() => {
      transitionTimer.current = null;
      change();
      setTransitioning(false);

      requestAnimationFrame(() => {
        const container = stage.current;
        if (!container) return;

        const destination = container.querySelector<HTMLElement>("[data-bubble-heading]");
        if (destination) {
          destination.focus({ preventScroll: true });
          container.scrollTop = 0;
        } else {
          container.scrollTop = overviewScroll.current;
          previousTopic.current?.focus({ preventScroll: true });
        }
      });
    }, reduced ? 0 : NAV_TRANSITION_MS);
  }, []);

  const handleBackToOverview = useCallback(() => {
    navigate(() => {
      setSelectedTopic(null);
      setSelectedPost(null);
      resetPostState();
      setPostOffset(0);
      setNavHistory([]);
      setDepthLevel(0);
      setFocusTimer(0);
      setFocusTimerActive(false);
    });
  }, [navigate, resetPostState, setFocusTimer]);

  function canDrill() {
    const now = Date.now();
    if (
      transitionTimer.current !== null ||
      now - lastDrillTime.current < COOLDOWN_MS
    ) return false;

    lastDrillTime.current = now;
    return true;
  }

  function handleTopicClick(topic: TopicDef) {
    if (!canDrill()) return;

    if (!isZoomed) {
      overviewScroll.current = stage.current?.scrollTop ?? 0;
      previousTopic.current = document.activeElement instanceof HTMLButtonElement
        ? document.activeElement
        : null;
    }

    setVisitedTopics((prev) => new Set(prev).add(topic.label.toLowerCase()));
    setFocusTimer(0);
    setFocusTimerActive(true);

    navigate(() => {
      setNavHistory((prev) => [...prev, { topic: selectedTopic, post: selectedPost }]);
      setDepthLevel((value) => value + 1);
      setSelectedTopic(topic);
      setSelectedPost(null);
      setPostOffset(0);
      resetPostState();
      void fetchTopicPosts(topic, 0);
      void fetchSubcategories(topic);
    });
  }

  function handlePostClick(post: Post) {
    if (!canDrill()) return;

    setVisitedPosts((prev) => new Set(prev).add(post.id));
    setFocusTimer(0);

    navigate(() => {
      setNavHistory((prev) => [...prev, { topic: selectedTopic, post: selectedPost }]);
      setDepthLevel((value) => value + 1);
      setSelectedPost(post);

      const cats = extractPostCategories(post);
      const query = cats[0] || post.text.split(" ").slice(0, 3).join(" ");
      const nextTopic: TopicDef = {
        label: query,
        color: selectedTopic?.color || "#007bff",
        isFeed: false,
      };

      setSelectedTopic(nextTopic);
      setPostOffset(0);
      resetPostState();
      void fetchTopicPosts(nextTopic, 0);
      setSubcategories(cats);
    });
  }

  function handlePaginate() {
    if (!selectedTopic || loadingPosts) return;
    const next = postOffset + POST_PAGE_SIZE;
    setPostOffset(next);
    void fetchTopicPosts(selectedTopic, next);
  }

  function handleBack() {
    const previous = navHistory[navHistory.length - 1];
    if (!previous?.topic) {
      handleBackToOverview();
      return;
    }

    const topic = previous.topic;
    navigate(() => {
      setNavHistory((history) => history.slice(0, -1));
      setDepthLevel((value) => Math.max(0, value - 1));
      setSelectedTopic(topic);
      setSelectedPost(previous.post);
      setFocusTimer(0);
      setPostOffset(0);
      resetPostState();
      void fetchTopicPosts(topic, 0);
      void fetchSubcategories(topic);
    });
  }

  function closeGoal() {
    setShowGoalPrompt(false);
    requestAnimationFrame(() => goalButton.current?.focus());
  }

  const fab = (
    <FabButton
      testId={token ? "bubbles-post-fab" : "bubbles-login-fab"}
      title={token ? "New post" : "Log in"}
      onClick={() => router.push(token ? "/" : "/login")}
      bottom={0}
      background="#a5efd5"
      color="#102e25"
      border="1px solid #c5ffeb"
      fontSize={token ? 28 : 13}
      label={token ? "+" : "Log in"}
    />
  );

  return (
    <div className="rs-bubbles" data-post-surface="dark">
      <FloatingButtons hideProfilePic hideComposer feedSettingsPath="/settings/bubbles" />

      <div
        ref={stage}
        className="bubble-stage"
        data-transitioning={transitioning}
      >
        <div className="bubble-overview" hidden={isZoomed}>
          <header className="bubble-header">
            <div className="bubble-heading">
              <h1>Bubbles</h1>
              <p>Choose a topic to explore related posts</p>
            </div>

            <div className="bubble-tools">
              <button
                ref={goalButton}
                type="button"
                className="bubble-intention"
                aria-expanded={showGoalPrompt}
                aria-controls={showGoalPrompt ? "bubble-goal-form" : undefined}
                onClick={() => setShowGoalPrompt((value) => !value)}
              >
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="9" />
                  <circle cx="12" cy="12" r="5" />
                  <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                </svg>
                {sessionGoal ? "Edit intention" : "Set an intention"}
              </button>

              {token && (
                <div
                  className="bubble-profile"
                  style={{
                    "--profile-x": `${Math.sin(profileBubble.x / 70) * 2}px`,
                    "--profile-y": `${Math.sin(profileBubble.y / 70) * 2}px`,
                  } as React.CSSProperties}
                >
                  <FloatingProfileBubble profilePic={profilePic} bubble={profileBubble} />
                </div>
              )}

              {!isZoomed && <div className="bubble-fab">{fab}</div>}
            </div>
          </header>

          {showGoalPrompt && (
            <SessionGoalPrompt
              initialGoal={sessionGoal ?? ""}
              onGoalSet={(goal) => {
                setSessionGoal(goal);
                closeGoal();
              }}
              onSkip={closeGoal}
            />
          )}

          {sessionGoal && !showGoalPrompt && (
            <p className="bubble-goal-summary" role="status">
              <strong>Your intention</strong> {sessionGoal}
            </p>
          )}

          <div className="bubble-field" aria-label="Topics" role="group">
            {bubbles.map((bubble, index) => (
              <OverviewBubble
                key={`${bubble.label}-${index}`}
                bubble={bubble}
                dimIfZoomed={isZoomed}
                onClick={() => handleTopicClick({
                  label: bubble.label,
                  color: bubble.color,
                  isFeed: bubble.isFeed,
                  tab: bubble.tab,
                })}
              />
            ))}
          </div>
        </div>

        {isZoomed && (
          <div className="bubble-exploration">
            <ContextBar
              navHistory={navHistory}
              selectedTopic={selectedTopic}
              selectedPost={selectedPost}
              sessionGoal={sessionGoal}
              focusTimer={focusTimer}
              depthLevel={depthLevel}
              onTakeBreak={handleBackToOverview}
            />

            {depthLevel > 1 && (
              <div
                data-testid="depth-glow"
                className="bubble-depth-glow"
                aria-hidden="true"
                style={{
                  background: `radial-gradient(ellipse at 50% 35%, ${
                    selectedTopic?.color || "#007bff"
                  }${Math.min(15 + depthLevel * 5, 40).toString(16).padStart(2, "0")}, transparent 68%)`,
                }}
              />
            )}

            <Constellation
              selectedPost={selectedPost}
              selectedTopic={selectedTopic}
              posts={posts}
              subcategories={subcategories}
              dimensions={dimensions}
              token={token}
              profilePic={profilePic}
              loadingPosts={loadingPosts}
              visitedTopics={visitedTopics}
              visitedPosts={visitedPosts}
              carouselIndex={carouselIndex}
              setCarouselIndex={setCarouselIndex}
              onTopicClick={handleTopicClick}
              onPostClick={handlePostClick}
              onBack={handleBack}
              onHome={handleBackToOverview}
              onPaginate={handlePaginate}
              onQuickAction={handleQuickAction}
            />

            <div className="bubble-fab bubble-explore-fab">{fab}</div>
          </div>
        )}
      </div>
    </div>
  );
}
