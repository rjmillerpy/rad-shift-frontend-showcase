"use client";
import { useMemo, useState } from "react";
import { MODE_OPEN_EVENT } from "../data/constants";
import { TOWN } from "../data/town";
import { TILE_IDS } from "../data/tileset";
import type { TilePosition } from "../data/schema";
import {
  DIRECTORY,
  locationName,
  type DirectoryEntry,
  type PlayerLocation,
} from "../systems/places";

type Props = {
  location: PlayerLocation;
  destination?: string | null;
  onRoute: (entry: DirectoryEntry) => void;
  onOpenFeed?: () => void;
};

function normalized(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

type MapGroup = {
  position: TilePosition;
  entries: DirectoryEntry[];
  number: number;
};

function groupEntries(entries: DirectoryEntry[]): MapGroup[] {
  const groups = new Map<string, MapGroup>();

  for (const entry of entries) {
    const { tileX, tileY } = entry.outside;
    const key = `${tileX},${tileY}`;
    const existing = groups.get(key);
    if (existing) {
      existing.entries.push(entry);
    } else {
      groups.set(key, {
        position: entry.outside,
        entries: [entry],
        number: groups.size + 1,
      });
    }
  }

  return Array.from(groups.values());
}

const GROUPS = groupEntries(DIRECTORY);

function mapPath(ids: readonly number[]): string {
  const segments: string[] = [];
  const { ground } = TOWN.map.layers;
  for (let y = 0; y < ground.length; y += 1) {
    let x = 0;
    while (x < ground[y].length) {
      if (!ids.includes(ground[y][x])) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < ground[y].length && ids.includes(ground[y][x])) x += 1;
      segments.push(`M${start} ${y}h${x - start}v1H${start}Z`);
    }
  }
  return segments.join("");
}

const ROADS = mapPath([TILE_IDS.ROAD, TILE_IDS.CROSSWALK]);
const PATHS = mapPath([TILE_IDS.SIDEWALK, TILE_IDS.PARK_PATH]);
const WATER = mapPath([TILE_IDS.WATER]);
const RAIL = mapPath([TILE_IDS.TRAIN_TRACK, TILE_IDS.TRAIN, TILE_IDS.TRAIN_BLUE]);
const BUILDINGS = mapPath([
  TILE_IDS.BUILDING_COMMERCIAL,
  TILE_IDS.BUILDING_MUNICIPAL,
  TILE_IDS.BUILDING_RESIDENTIAL,
  TILE_IDS.TRAIN_PLATFORM,
]);

function TownMap({
  location,
  destination,
  results,
}: {
  location: PlayerLocation;
  destination?: string | null;
  results: DirectoryEntry[];
}) {
  const { width, height } = TOWN.map;
  const player = location.outside;
  const resultIds = new Set(results.map((entry) => entry.venue.entityId));

  return (
    <figure className="amble-map-figure">
      <svg
        viewBox={`-3 -3 ${width + 6} ${height + 6}`}
        role="img"
        aria-label={`Town map. You are at ${locationName(location)}. Numbered markers correspond to the directory.`}
        data-testid="amble-town-map"
      >
        <rect x="-3" y="-3" width={width + 6} height={height + 6} fill="#dbe8cc" />
        <path d={PATHS} fill="#f7f1de" />
        <path d={ROADS} fill="#9fa9a2" />
        <path d={BUILDINGS} fill="#c8ab8d" />
        <path d={RAIL} fill="#777a80" />
        <path d={WATER} fill="#599cc4" />

        <g className="amble-map-labels">
          {TOWN.mapLabels.map(({ x, y, text, rotate }) => (
            <text
              key={text}
              x={x}
              y={y}
              transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
            >
              {text}
            </text>
          ))}
        </g>

        {GROUPS.map((group) => {
          const active = group.entries.some((entry) =>
            entry.venue.entityId === destination,
          );
          const match = group.entries.some((entry) =>
            resultIds.has(entry.venue.entityId),
          );

          return (
            <g
              key={group.number}
              transform={`translate(${group.position.tileX + 0.5} ${group.position.tileY + 0.5})`}
              opacity={match || active ? 1 : 0.28}
            >
              <title>
                {group.entries.map((entry) => entry.mode.name).join(", ")}
              </title>
              <circle
                r={active ? 3.2 : 2.35}
                fill={active ? "#9b4c14" : "#115e47"}
                stroke="#fff8e3"
                strokeWidth="0.45"
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="2.8"
                fontWeight="700"
                fill="#fff"
              >
                {group.number}
              </text>
            </g>
          );
        })}

        <g transform={`translate(${player.tileX + 0.5} ${player.tileY + 0.5})`}>
          <title>You are here</title>
          <circle r="2.1" fill="#fff" stroke="#23333c" strokeWidth="0.4" />
          <circle r="1.35" fill="#b42658" />
        </g>
      </svg>
      <figcaption>
        <span className="amble-you-dot" aria-hidden="true" />
        You are here · {locationName(location)}
      </figcaption>
      <p className="amble-muted">
        Numbers mark venues and shared entrances. North is up.
      </p>
    </figure>
  );
}

export default function TownDirectory({
  location,
  destination,
  onRoute,
  onOpenFeed,
}: Props) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const term = normalized(query.trim());
    if (!term) return DIRECTORY;

    return DIRECTORY.filter(({ mode, venue, address }) =>
      normalized([
        mode.name,
        mode.description,
        venue.speaker,
        venue.action,
        address,
      ].join(" ")).includes(term),
    );
  }, [query]);

  function openFeed(entry: DirectoryEntry) {
    onOpenFeed?.();
    window.dispatchEvent(new CustomEvent(MODE_OPEN_EVENT, {
      detail: { mode: entry.mode.key },
    }));
  }

  return (
    <div data-testid="amble-directory" className="amble-directory">
      <h2>Town map &amp; directory</h2>
      <p className="amble-muted">
        Find a place to walk to or open its feed here.
      </p>

      <div className="amble-directory-layout">
        <TownMap
          location={location}
          destination={destination}
          results={results}
        />

        <section className="amble-directory-list" aria-label="Feed venues">
          <label htmlFor="amble-directory-search">Search places and feeds</label>
          <input
            id="amble-directory-search"
            type="search"
            data-initial-focus
            placeholder="Try café, Radio or library"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          <p className="amble-muted" role="status">
            {results.length} {results.length === 1 ? "venue" : "venues"}
          </p>

          {results.length === 0 && (
            <p>
              No matching places.{" "}
              <button type="button" onClick={() => setQuery("")}>
                Clear search
              </button>
            </p>
          )}

          <ul>
            {results.map((entry) => {
              const group = GROUPS.find((item) => item.entries.includes(entry));
              return (
                <li
                  key={entry.venue.entityId}
                  data-testid={`amble-directory-${entry.mode.key}`}
                  className={destination === entry.venue.entityId ? "is-destination" : ""}
                >
                  <div className="amble-directory-name">
                    <span className="amble-map-number">{group?.number}</span>
                    <strong>{entry.mode.name}</strong>
                  </div>
                  <div>{entry.venue.speaker}</div>
                  <div className="amble-muted">{entry.address}</div>

                  <div className="amble-actions">
                    <button
                      type="button"
                      onClick={() => onRoute(entry)}
                    >
                      Show me the way
                    </button>
                    <button
                      type="button"
                      className="amble-primary"
                      onClick={() => openFeed(entry)}
                    >
                      Open feed
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
