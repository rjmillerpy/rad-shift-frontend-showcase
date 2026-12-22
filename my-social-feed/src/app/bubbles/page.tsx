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
  useCarouselAutoRotate,
  useFocusTimer,
  useAllTopics,
  useViewportDimensions,
} from "./useAnimation";
import { useFloatingPosts } from "./useFloatingPosts";
import SessionGoalPrompt from "./SessionGoalPrompt";
import ContextBar from "./ContextBar";
import { FloatingProfileBubble } from "./ProfileBubble";
import Constellation from "./Constellation";
import OverviewBubble from "./OverviewBubble";
import FabButton from "./FabButton";
import "./bubbles.css";
import "./floating-posts.css";

const TOPIC_POP_MS = 220;

const FIXED_PROFILE = {
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
};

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

  const [poppedTopics, setPoppedTopics] = useState<Set<string>>(new Set());
  const [poppingTopics, setPoppingTopics] = useState<Set<string>>(new Set());
  const [topicAnnouncement, setTopicAnnouncement] = useState("");

  const lastDrillTime = useRef(0);
  const transitionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const goalButton = useRef<HTMLButtonElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const overviewScroll = useRef(0);
  const previousTopic = useRef<HTMLButtonElement | null>(null);
  const topicField = useRef<HTMLDivElement>(null);
  const restoreTopicsButton = useRef<HTMLButtonElement>(null);
  const restoreTopicFocus = useRef(false);

  const popTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>(),
  );

  const dimensions = useViewportDimensions();

  const {
    profilePic, bubbleSettings, subcategories, setSubcategories,
    posts, setPosts, loadingPosts, fetchSubcategories, fetchTopicPosts,
    resetPostState,
  } = useBubblesData(token);

  const isZoomed = !!(selectedTopic || selectedPost);
  const allTopicsList = useAllTopics(dimensions, bubbleSettings);

  const topics = allTopicsList.map((bubble, id) => ({
    bubble,
    id,
    key: `${bubble.tab ?? "topic"}:${bubble.label.toLowerCase()}`,
  }));

  // Popped topics remain mounted only while their exit animation runs.
  const visibleTopics = topics.filter(({ key }) =>
    !poppedTopics.has(key) || poppingTopics.has(key),
  );

  const {
    register: registerTopic,
    hold: holdTopic,
    reduced: reducedTopics,
  } = useFloatingPosts({
    field: topicField,
    ids: visibleTopics.map(({ id }) => id),
    identity: JSON.stringify(topics.map(({ key }) => key)),
    fallbackWidth: Math.max(1, dimensions.w - 24),
    viewportHeight: dimensions.h,
    mode: "topics",
    paused: isZoomed,
    totalCount: topics.length,
  });

  const { carouselIndex, setCarouselIndex } = useCarouselAutoRotate(posts);
  const { focusTimer, setFocusTimer } = useFocusTimer(focusTimerActive);
  const handleQuickAction = useQuickAction(setPosts);

  useEffect(() => {
    const timers = popTimers.current;

    return () => {
      if (transitionTimer.current !== null) {
        clearTimeout(transitionTimer.current);
      }

      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (!restoreTopicFocus.current || isZoomed) return;
    restoreTopicFocus.current = false;

    const next = topicField.current?.querySelector<HTMLButtonElement>(
      '.floating-topic[data-popping="false"] .bubble-topic',
    );

    (next ?? restoreTopicsButton.current)?.focus({ preventScroll: true });
  }, [poppedTopics, poppingTopics, isZoomed]);

  function popTopic(id: number, key: string, label: string) {
    if (
      isZoomed ||
      poppedTopics.has(key) ||
      popTimers.current.has(key)
    ) return;

    const node = topicField.current?.querySelector<HTMLElement>(
      `[data-topic-id="${id}"]`,
    );

    const hadFocus = !!node?.contains(document.activeElement);

    holdTopic(id, true);

    // Record the dismissal immediately. The timer only finishes the exit.
    setPoppedTopics((current) => new Set(current).add(key));
    setPoppingTopics((current) => new Set(current).add(key));
    setTopicAnnouncement(`${label} popped`);

    const timer = setTimeout(() => {
      popTimers.current.delete(key);

      if (
        hadFocus &&
        (document.activeElement === document.body ||
          node?.contains(document.activeElement))
      ) {
        restoreTopicFocus.current = true;
      }

      setPoppingTopics((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });

      holdTopic(id, false);
    }, TOPIC_POP_MS);

    popTimers.current.set(key, timer);
  }

  function bringBackTopics() {
    popTimers.current.forEach((timer) => clearTimeout(timer));
    popTimers.current.clear();

    topics.forEach(({ id, key }) => {
      if (poppingTopics.has(key)) holdTopic(id, false);
    });

    restoreTopicFocus.current = true;
    setPoppingTopics(new Set());
    setPoppedTopics(new Set());
    setTopicAnnouncement("Popped topics restored");
  }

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

        const destination = container.querySelector<HTMLElement>(
          "[data-bubble-heading]",
        );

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
      setNavHistory((prev) => [
        ...prev,
        { topic: selectedTopic, post: selectedPost },
      ]);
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
      setNavHistory((prev) => [
        ...prev,
        { topic: selectedTopic, post: selectedPost },
      ]);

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
      <FloatingButtons
        hideProfilePic
        hideComposer
        feedSettingsPath="/settings/bubbles"
      />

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
              {poppedTopics.size > 0 && (
                <button
                  ref={restoreTopicsButton}
                  type="button"
                  className="bubble-intention"
                  aria-label="bring back popped topics"
                  onClick={bringBackTopics}
                >
                  bring back popped topics
                </button>
              )}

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
                <div className="bubble-profile">
                  <FloatingProfileBubble
                    profilePic={profilePic}
                    bubble={FIXED_PROFILE}
                  />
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

          <div className="bubble-restore-row" aria-hidden="true" />

          <span className="bubble-sr-only" aria-live="polite" aria-atomic="true">
            {topicAnnouncement}
          </span>

          <div
            ref={topicField}
            className="bubble-field floating-topic-field"
            aria-label="Topics"
            role="group"
            data-reduced={reducedTopics}
          >
            {visibleTopics.map(({ bubble, id, key }) => (
              <OverviewBubble
                key={`${key}-${id}`}
                id={id}
                bubble={bubble}
                dimIfZoomed={isZoomed}
                popping={poppingTopics.has(key)}
                reduced={reducedTopics}
                register={registerTopic}
                hold={holdTopic}
                onPop={() => popTopic(id, key, bubble.label)}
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
