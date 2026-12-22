"use client";
import React, { useMemo, useState } from "react";
import { AvatarSchema, type Avatar, type AvatarHalf } from "../data/schema";
import HalfPicker from "./HalfPicker";
import AvatarPreview from "./AvatarPreview";
import { DEFAULT_HALF, randomAvatarHalf } from "./constants";

type Props = {
  initial?: Avatar;
  saving?: boolean;
  saveError?: string | null;
  onSave: (avatar: Avatar) => Promise<void>;
  onCancel?: () => void;
};

const actionStyle: React.CSSProperties = {
  minWidth: 44,
  minHeight: 44,
  maxWidth: "100%",
  whiteSpace: "normal",
  overflowWrap: "anywhere",
  textTransform: "lowercase",
};

export default function CharacterCreator({
  initial,
  saving = false,
  saveError,
  onSave,
  onCancel,
}: Props) {
  const [left, setLeft] = useState<AvatarHalf>(initial?.left ?? DEFAULT_HALF);
  const [right, setRight] = useState<AvatarHalf>(initial?.right ?? DEFAULT_HALF);
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const avatar = useMemo(() => ({ left, right }), [left, right]);

  function randomize() {
    if (saving) return;
    const nextLeft = randomAvatarHalf();
    const nextRight = randomAvatarHalf();
    setLeft(nextLeft);
    setRight(nextRight);
    setError(null);
    setAnnouncement(
      `Avatar randomized. Left ${nextLeft.hairstyle} hair and ` +
      `${nextLeft.clothing.replace(/_/g, " ")}. Right ` +
      `${nextRight.hairstyle} hair and ` +
      `${nextRight.clothing.replace(/_/g, " ")}.`,
    );
  }

  async function save() {
    if (saving) return;
    const result = AvatarSchema.safeParse(avatar);
    if (!result.success) {
      setError("Please pick every option before saving.");
      return;
    }
    setError(null);
    await onSave(result.data);
  }

  return (
    <div
      className="amble-creator"
      data-testid="amble-character-creator"
      style={{ minWidth: 0, maxWidth: "100%", boxSizing: "border-box" }}
    >
      <style>{`
        .amble-creator .amble-creator-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 240px) minmax(0, 1fr);
          gap: 16px;
          min-inline-size: 0;
          width: 100%;
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        .amble-creator .amble-preview-column {
          min-width: 0;
          max-width: 100%;
          align-self: start;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
        }

        .amble-creator .amble-actions {
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 8px;
          min-width: 0;
          max-width: 100%;
        }

        .amble-creator button:focus-visible {
          outline: 3px solid currentColor;
          outline-offset: 3px;
        }

        .amble-creator .amble-swatch[aria-pressed="true"] {
          box-shadow: inset 0 0 0 2px currentColor;
        }

        .amble-creator .amble-avatar-announcement {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }

        @media (max-width: 820px) {
          .amble-creator .amble-creator-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .amble-creator .amble-preview-column {
            grid-row: 1;
            width: 100%;
          }

          .amble-creator .amble-half {
            width: 100%;
            min-width: 0;
            box-sizing: border-box;
          }
        }
      `}</style>

      <h2 aria-label="Your Avatar" style={{ textTransform: "lowercase" }}>
        Your Avatar
      </h2>
      <p className="amble-muted">
        choose each side separately or copy one side to match.
      </p>

      <fieldset disabled={saving} className="amble-creator-grid">
        <HalfPicker side="left" half={left} onChange={setLeft} />

        <div className="amble-preview-column">
          <AvatarPreview avatar={avatar} scale={1.5} />
          <div className="amble-actions">
            <button
              type="button"
              data-testid="amble-creator-randomize"
              onClick={randomize}
              style={actionStyle}
            >
              randomize
            </button>
            <button
              type="button"
              data-testid="amble-creator-match-left-to-right"
              aria-label="Copy left to right →"
              onClick={() => {
                setRight({ ...left });
                setAnnouncement("Left side copied to right.");
              }}
              style={actionStyle}
            >
              Copy left to right →
            </button>
            <button
              type="button"
              data-testid="amble-creator-match-right-to-left"
              aria-label="← Copy right to left"
              onClick={() => {
                setLeft({ ...right });
                setAnnouncement("Right side copied to left.");
              }}
              style={actionStyle}
            >
              ← Copy right to left
            </button>
          </div>
        </div>

        <HalfPicker side="right" half={right} onChange={setRight} />
      </fieldset>

      <p
        className="amble-avatar-announcement"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </p>

      {(error ?? saveError) && (
        <p role="alert" className="amble-error-text" data-testid="amble-creator-error">
          {error ?? saveError}
        </p>
      )}

      <div className="amble-actions amble-creator-actions">
        {onCancel && (
          <button
            type="button"
            data-testid="amble-creator-cancel"
            aria-label="Cancel"
            disabled={saving}
            onClick={onCancel}
            style={actionStyle}
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          className="amble-primary"
          data-testid="amble-creator-save"
          aria-label={saving ? "Saving…" : "Save avatar"}
          onClick={() => void save()}
          disabled={saving}
          style={actionStyle}
        >
          {saving ? "Saving…" : "Save avatar"}
        </button>
      </div>
    </div>
  );
}
