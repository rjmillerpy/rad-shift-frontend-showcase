"use client";
import React, { useState } from "react";
import { AvatarSchema, type Avatar, type AvatarHalf } from "../data/schema";
import HalfPicker from "./HalfPicker";
import AvatarPreview from "./AvatarPreview";
import { DEFAULT_HALF } from "./constants";

type Props = {
  initial?: Avatar;
  saving?: boolean;
  saveError?: string | null;
  onSave: (avatar: Avatar) => Promise<void>;
  onCancel?: () => void;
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

  async function save() {
    if (saving) return;
    const result = AvatarSchema.safeParse({ left, right });
    if (!result.success) {
      setError("Please pick every option before saving.");
      return;
    }
    setError(null);
    await onSave(result.data);
  }

  return (
    <div className="amble-creator" data-testid="amble-character-creator">
      <h2>Your Avatar</h2>
      <p className="amble-muted">
        Choose each side separately or copy one side to match.
      </p>

      <fieldset disabled={saving} className="amble-creator-grid">
        <HalfPicker side="left" half={left} onChange={setLeft} />

        <div className="amble-preview-column">
          <AvatarPreview avatar={{ left, right }} scale={1.5} />
          <div className="amble-actions">
            <button
              type="button"
              data-testid="amble-creator-match-left-to-right"
              onClick={() => setRight({ ...left })}
            >
              Copy left to right →
            </button>
            <button
              type="button"
              data-testid="amble-creator-match-right-to-left"
              onClick={() => setLeft({ ...right })}
            >
              ← Copy right to left
            </button>
          </div>
        </div>

        <HalfPicker side="right" half={right} onChange={setRight} />
      </fieldset>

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
            disabled={saving}
            onClick={onCancel}
          >
            Cancel
          </button>
        )}
        <button
          type="button"
          className="amble-primary"
          data-testid="amble-creator-save"
          onClick={() => void save()}
          disabled={saving}
        >
          {saving ? "Saving…" : "Save avatar"}
        </button>
      </div>
    </div>
  );
}
