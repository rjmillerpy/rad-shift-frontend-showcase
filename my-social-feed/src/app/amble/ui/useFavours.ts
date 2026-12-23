import { useCallback, useEffect, useRef, useState } from "react";
import type { EntityAnchor, TilePosition } from "../data/schema";
import { TOWN } from "../data/town";
import {
  activeWalk, advanceWalk, answer, daily, directions, finish, props,
  ROOM_EVENT, saveWalk, WAIT_EVENT,
  type Prop, type Visit, type Waiting, type Walk,
} from "../systems/favours";
import { residentOffer } from "../systems/handlers";
import { initialLocation, LOCATION_EVENT, type PlayerLocation } from "../systems/places";

type Choice = { label: string; select: () => void };
export type Speech = {
  text: string;
  choices: Choice[];
  emphasis?: boolean;
  visit?: Visit;
  pick?: (p: Prop) => void;
};

function waiting(detail: Waiting) {
  window.dispatchEvent(new CustomEvent(WAIT_EVENT, { detail }));
}

export function useFavours(
  show: (speech: Speech) => void,
  close: () => void,
  chat: (entity: EntityAnchor) => void,
) {
  const location = useRef(initialLocation());
  const current = useRef<Walk | null>(null);
  const [walking, setWalking] = useState(false);

  const update = useCallback((walk: Walk, position: TilePosition, replace?: string) => {
    const next = advanceWalk(walk, position);
    if (replace || current.current === null) waiting({ walk, replace });
    if (next.reply) {
      finish(walk.day);
      current.current = null;
      setWalking(false);
      show({ text: next.reply, choices: [{ label: "anytime", select: close }] });
      return;
    }
    if (replace || next.walk !== walk) saveWalk(next.walk);
    current.current = next.walk;
    setWalking(true);
  }, [show, close]);

  useEffect(() => {
    function move(event: Event) {
      const next = (event as CustomEvent<PlayerLocation>).detail;
      location.current = next;
      if (next.mapId !== TOWN.map.id) {
        current.current = null;
        setWalking(false);
        return;
      }
      const walk = current.current?.day === daily().day ? current.current : activeWalk();
      if (walk) update(walk, next.position);
      else {
        current.current = null;
        setWalking(false);
        waiting(null);
      }
    }

    function enter(event: Event) {
      const visit = (event as CustomEvent<Visit>).detail;
      const npc = visit.room.entities.find(e => e.type === "npc");
      const coffee = { label: "just here for coffee", select: close };
      const casual = npc ? [{ label: "just chat", select: () => chat(npc) }] : [];
      function pick(p: Prop | "hint" | "tell me") {
        const { text, done } = answer(visit, p);
        show(done ? { text, visit, choices: [...casual, coffee] }
          : { text, visit, choices, pick, emphasis: p === "hint" });
      }
      const choices = [
        ...props.map(p => ({ label: "the " + p + "?", select: () => pick(p) })),
        { label: "hint", select: () => pick("hint") },
        { label: "tell me", select: () => pick("tell me") },
        ...casual, coffee,
      ];
      show({ text: "i moved something. can you tell?", visit, choices, pick });
    }

    window.addEventListener(LOCATION_EVENT, move);
    window.addEventListener(ROOM_EVENT, enter);
    return () => {
      window.removeEventListener(LOCATION_EVENT, move);
      window.removeEventListener(ROOM_EVENT, enter);
    };
  }, [show, update, close, chat]);

  function route(walk: Walk, resident?: EntityAnchor) {
    const start = location.current.position;
    const goal = "meet me by the " + walk.goal.name + ".";
    const via = walk.via && !walk.passed ? " take the long way past the " + walk.via.name + "?" : "";
    const choices: Choice[] = [
      { label: resident ? "let’s go" : "keep walking", select: () => {
        close();
        if (resident && walk.day === daily().day) update(walk, start, resident.id);
      } },
      { label: "hint", select: () => show({ text: directions(walk, start, true), emphasis: true, choices }) },
      { label: "tell me", select: () => show({ text: directions(walk, start, false), choices }) },
    ];
    if (resident) choices.push({ label: "just chat", select: () => chat(resident) });
    choices.push({ label: "maybe later", select: () => {
      finish(walk.day);
      current.current = null;
      setWalking(false);
      waiting(null);
      close();
    } });
    show({ text: goal + via, choices });
  }

  return {
    offer(resident: EntityAnchor) {
      const walk = residentOffer(resident, location.current.position);
      if (!walk) return false;
      finish(walk.day);
      route(walk, resident);
      return true;
    },
    recall: walking ? () => {
      if (current.current) route(current.current);
    } : null,
  };
}
