"use client";
import React from "react";
import { Panel } from "@/components/softtouch/Panel";
import { Surface } from "@/components/softtouch/Surface";
import { OPTIMAL_TIMES } from "./constants";

type ShareLinks = {
  twitter: string;
  facebook: string;
  linkedin: string;
};

type MonetizationProps = {
  monetized: boolean;
  onMonetizedChange: (v: boolean) => void;
  adPlacement: string;
  onAdPlacementChange: (v: string) => void;
};

export function MonetizationPanel({
  monetized, onMonetizedChange, adPlacement, onAdPlacementChange,
}: MonetizationProps) {
  return (
    <Panel className="rs-blog-card rs-stack">
      <h3>Monetization</h3>
      <label className="rs-check">
        <input data-testid="monetize-toggle" type="checkbox" checked={monetized}
          onChange={(e) => onMonetizedChange(e.target.checked)} />
        <span>Monetize this post (earn from ads + subscription pool)</span>
      </label>
      {monetized && (
        <div data-testid="ad-options">
          <p className="rs-small">Ad placement:</p>
          {(["minimal", "standard"] as const).map((opt) => (
            <label key={opt} className="rs-check">
              <input type="radio" name="ad_placement" value={opt} checked={adPlacement === opt}
                onChange={() => onAdPlacementChange(opt)} data-testid={`ad-${opt}`} />
              <span>
                {opt === "minimal" ? "Minimal (top + bottom)" : "Standard (top + inline + bottom)"}
              </span>
            </label>
          ))}
        </div>
      )}
    </Panel>
  );
}

type SocialSharingProps = {
  autoShare: boolean;
  onAutoShareChange: (v: boolean) => void;
  shareLinks: ShareLinks;
};

export function SocialSharingPanel({ autoShare, onAutoShareChange, shareLinks }: SocialSharingProps) {
  return (
    <Panel className="rs-blog-card rs-stack">
      <h3>Social Sharing</h3>
      <label className="rs-check">
        <input data-testid="auto-share" type="checkbox" checked={autoShare}
          onChange={(e) => onAutoShareChange(e.target.checked)} />
        <span>Auto-share on publish</span>
      </label>
      {autoShare && (
        <div data-testid="share-links" className="rs-small">
          <p>Share links (generated on publish):</p>
          <div>Twitter: <a className="rs-link" href={shareLinks.twitter} target="_blank" rel="noopener">Share</a></div>
          <div>Facebook: <a className="rs-link" href={shareLinks.facebook} target="_blank" rel="noopener">Share</a></div>
          <div>LinkedIn: <a className="rs-link" href={shareLinks.linkedin} target="_blank" rel="noopener">Share</a></div>
        </div>
      )}
    </Panel>
  );
}

type SchedulerProps = {
  scheduleEnabled: boolean;
  onScheduleEnabledChange: (v: boolean) => void;
  scheduleDate: string;
  onScheduleDateChange: (v: string) => void;
  scheduleTime: string;
  onScheduleTimeChange: (v: string) => void;
};

export function SchedulerPanel({
  scheduleEnabled, onScheduleEnabledChange, scheduleDate, onScheduleDateChange,
  scheduleTime, onScheduleTimeChange,
}: SchedulerProps) {
  return (
    <Panel className="rs-blog-card rs-stack">
      <h3>Schedule</h3>
      <label className="rs-check">
        <input data-testid="schedule-toggle" type="checkbox" checked={scheduleEnabled}
          onChange={(e) => onScheduleEnabledChange(e.target.checked)} />
        <span>Schedule for later</span>
      </label>
      {scheduleEnabled && (
        <div data-testid="schedule-options" className="rs-stack rs-small">
          <div className="rs-row rs-blog-schedule">
            <Surface surfaceRole="well" className="rs-grow">
              <input data-testid="schedule-date" type="date" value={scheduleDate}
                className="st-field rs-blog-field"
                onChange={(e) => onScheduleDateChange(e.target.value)} />
            </Surface>
            <Surface surfaceRole="well" className="rs-grow">
              <input data-testid="schedule-time" type="time" value={scheduleTime}
                className="st-field rs-blog-field"
                onChange={(e) => onScheduleTimeChange(e.target.value)} />
            </Surface>
          </div>
          <p>Optimal posting times:</p>
          {OPTIMAL_TIMES.map((t) => (
            <div key={t.day}>
              <strong>{t.day} {t.time}</strong> — {t.reason}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
