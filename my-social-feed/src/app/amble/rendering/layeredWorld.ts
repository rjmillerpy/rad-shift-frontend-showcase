import * as Phaser from "phaser";
import { setArtDensity } from "./pixelArt";
import { blockAt, roofLabel, type Bounds, type StreetMap } from "./streetEdges";
import { TILE_IDS, TILE_SIZE_PX, type TileId } from "../data/tileset";
import { TOWN } from "../data/town";
import { buildingName, tileCenter } from "../systems/places";
import { venueFor } from "../systems/venues";
import {
  buildWorldPlan,
  CHARACTER_FEET_OFFSET,
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  characterDepth,
  DEPTH,
  OBJECTS,
  STATIC_LAYERS,
  type Placement,
  type StaticLayer,
  type Visual,
  type WorldMap,
  type WorldPlan,
} from "./worldModel";
import {
  paintObject,
  paintResident,
  paintTile,
} from "./placeholderArt";
import {
  interiorCell,
  interiorPropFor,
  paintInteriorProp,
} from "./interiorArt";
import {
  createPlayer as createLegacyPlayer,
  drawAnchors as drawLegacyAnchors,
  drawGround as drawLegacyGround,
} from "../scenes/worldPresentation";

const CHUNK_TILES = 8;
const CHUNK_PX = CHUNK_TILES * TILE_SIZE_PX;
// Match the avatar's source-to-display ratio without changing world units.
// One texture pixel per art pixel. The art is laid out on a 32-unit grid
// per 32-px tile, and the camera scales it up with nearest-neighbour
// sampling, so it stays blocky at any zoom. (PREVIEW_HEIGHT_PX is the
// character creator's CSS size, not the avatar art's resolution: using it
// here made every chunk texture 6.25 times wider and taller.)
export const ART_DENSITY = 1;

function artPx(worldPx: number): number {
  return Math.round(worldPx * ART_DENSITY);
}

/** Each chunk repeats its last row and column under the next one, so no seam shows at fractional zoom. */
const CHUNK_OVERLAP_PX = 1;
const CULL_MARGIN = 64;
const LABEL_GAP = 4;
const LABEL_ANCHOR_RADIUS = TILE_SIZE_PX / 2;

let instanceNumber = 0;

type Chunk = {
  x: number;
  y: number;
  width: number;
  height: number;
  image: Phaser.GameObjects.Image;
};

type Actor = {
  image: Phaser.GameObjects.Image;
};

type Label = {
  object: Phaser.GameObjects.Text;
  anchorX: number;
  anchorY: number;
  aboveY: number;
  preferBelow: boolean;
  roof?: Bounds;
};

type VisualPass = {
  placement: Placement;
  visual: Visual;
  foreground: boolean;
};

type ArtBounds = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

function hash(value: string): number {
  let result = 17;

  for (let i = 0; i < value.length; i += 1) {
    result = (Math.imul(result, 31) + value.charCodeAt(i)) >>> 0;
  }

  return result;
}

function structural(tile: number): boolean {
  return tile === TILE_IDS.BUILDING_COMMERCIAL ||
    tile === TILE_IDS.BUILDING_MUNICIPAL ||
    tile === TILE_IDS.BUILDING_RESIDENTIAL;
}

function railway(tile: number): boolean {
  return tile === TILE_IDS.TRAIN_TRACK ||
    tile === TILE_IDS.TRAIN ||
    tile === TILE_IDS.TRAIN_BLUE;
}

function asphalt(tile: number): boolean {
  return tile === TILE_IDS.ROAD ||
    tile === TILE_IDS.CROSSWALK;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function overlapsFountain(
  x: number,
  y: number,
  halfWidth: number,
  height: number,
  fountain: ArtBounds,
  gap = 0,
): boolean {
  return x + halfWidth > fountain.left - gap &&
    x - halfWidth < fountain.right + gap &&
    y > fountain.top - gap &&
    y - height < fountain.bottom + gap;
}

export class LayeredWorld {
  private readonly prefix = `amble-world-${instanceNumber++}`;
  private readonly ownedTextures = new Set<string>();
  private readonly chunks: Chunk[] = [];
  private readonly residents: Actor[] = [];
  private readonly labels: Label[] = [];
  private readonly fountains: ArtBounds[] = [];
  private readonly passes = new Map<StaticLayer, VisualPass[]>();
  private readonly heightPx: number;
  private readonly occupied = new Set<number>();

  private player: Phaser.GameObjects.Image | null = null;
  private reducedMotion = false;
  private destroyed = false;
  private lastView = "";
  private lastLabelLeft = Number.NaN;
  private lastLabelTop = Number.NaN;
  private lastLabelRight = Number.NaN;
  private lastLabelBottom = Number.NaN;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly plan: WorldPlan,
  ) {
    const { map } = plan;
    this.heightPx = map.height * map.tileHeight;

    for (const layer of STATIC_LAYERS) this.passes.set(layer, []);

    for (const { position } of map.entities) {
      this.occupied.add(position.tileY * map.width + position.tileX);
    }

    if ("exitTile" in map) {
      this.occupied.add(
        map.exitTile.tileY * map.width + map.exitTile.tileX,
      );

      for (const stair of map.staircases ?? []) {
        this.occupied.add(stair.tileY * map.width + stair.tileX);
      }
    }

    for (const placement of plan.objects) {
      const spec = OBJECTS[placement.kind];

      this.passes.get(spec.layer)?.push({
        placement,
        visual: spec.visual,
        foreground: false,
      });

      if (spec.foreground) {
        this.passes.get("canopy")?.push({
          placement,
          visual: spec.foreground,
          foreground: true,
        });
      }
    }

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  build(): void {
    const { map } = this.plan;

    for (let row = 0; row < map.height; row += CHUNK_TILES) {
      for (let col = 0; col < map.width; col += CHUNK_TILES) {
        this.buildChunk(col, row, false);
        this.buildChunk(col, row, true);
      }
    }

    this.createResidents();
    this.createLabels();

    this.scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.update, this);

    // Camera follow and zoom can change worldView after POST_UPDATE.
    this.scene.cameras.main.on(
      Phaser.Cameras.Scene2D.Events.PRE_RENDER,
      this.layoutLabels,
      this,
    );
  }

  attachPlayer(player: Phaser.GameObjects.Image): void {
    this.player = player;
    this.update();
  }

  setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  private createTexture(
    key: string,
    width: number,
    height: number,
  ): Phaser.Textures.CanvasTexture {
    const texture = this.scene.textures.createCanvas(key, width, height);

    if (!texture) {
      throw new Error(`Unable to allocate world texture ${key}`);
    }

    this.ownedTextures.add(key);
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

    return texture;
  }

  private buildChunk(
    col: number,
    row: number,
    foreground: boolean,
  ): void {
    const { map } = this.plan;
    const x = col * map.tileWidth;
    const y = row * map.tileHeight;

    const width = Math.min(CHUNK_PX, map.width * map.tileWidth - x);
    const height = Math.min(CHUNK_PX, map.height * map.tileHeight - y);

    const key = `${this.prefix}-${foreground ? "front" : "back"}-${col}-${row}`;

    const layers: readonly StaticLayer[] = foreground
      ? ["canopy", "train"]
      : ["ground", "detail", "objects"];

    if (foreground && !this.hasForeground(col, row, width, height)) return;

    const artWidth = artPx(width);
    const artHeight = artPx(height);

    const texture = this.createTexture(
      key,
      artWidth + CHUNK_OVERLAP_PX,
      artHeight + CHUNK_OVERLAP_PX,
    );

    const ctx = texture.getContext();
    ctx.imageSmoothingEnabled = false;
    setArtDensity(ctx, ART_DENSITY);

    for (const layer of layers) {
      if (
        layer !== "objects" &&
        (layer === "ground" || !("exitTile" in map))
      ) {
        this.paintChunkTiles(ctx, col, row, width, height, layer);
      }

      for (const pass of this.passes.get(layer) ?? []) {
        const spec = OBJECTS[pass.placement.kind];
        const centre = tileCenter(map, pass.placement.position);
        const left = centre.x - spec.anchor.x;
        const top = centre.y - spec.anchor.y;

        if (
          left >= x + width ||
          top >= y + height ||
          left + spec.size.width <= x ||
          top + spec.size.height <= y
        ) continue;

        ctx.save();
        ctx.translate(artPx(left - x), artPx(top - y));
        ctx.beginPath();
        ctx.rect(0, 0, artPx(spec.size.width), artPx(spec.size.height));
        ctx.clip();

        this.paintVisual(ctx, pass);
        ctx.restore();
      }
    }

    const canvas = texture.getSourceImage() as HTMLCanvasElement;

    ctx.drawImage(
      canvas,
      artWidth - 1, 0, 1, artHeight,
      artWidth, 0, CHUNK_OVERLAP_PX, artHeight,
    );

    ctx.drawImage(
      canvas,
      0, artHeight - 1, artWidth + CHUNK_OVERLAP_PX, 1,
      0, artHeight, artWidth + CHUNK_OVERLAP_PX, CHUNK_OVERLAP_PX,
    );

    texture.refresh();

    const image = this.scene.add.image(x, y, key)
      .setOrigin(0, 0)
      .setDisplaySize(
        width + CHUNK_OVERLAP_PX / ART_DENSITY,
        height + CHUNK_OVERLAP_PX / ART_DENSITY,
      )
      .setDepth(foreground ? DEPTH.canopy : DEPTH.ground);

    this.chunks.push({ x, y, width, height, image });
  }

  private hasForeground(
    col: number,
    row: number,
    width: number,
    height: number,
  ): boolean {
    const { map } = this.plan;

    if (!("exitTile" in map)) {
      for (let y = row; y < row + height / map.tileHeight; y += 1) {
        for (let x = col; x < col + width / map.tileWidth; x += 1) {
          const tile = map.layers.ground[y][x];

          if (
            tile === TILE_IDS.TRAIN_TRACK ||
            tile === TILE_IDS.TRAIN ||
            tile === TILE_IDS.TRAIN_BLUE ||
            (
              structural(tile) &&
              structural(map.layers.ground[y + 1]?.[x])
            )
          ) return true;
        }
      }
    }

    const left = col * map.tileWidth;
    const top = row * map.tileHeight;

    return (this.passes.get("canopy") ?? []).some(({ placement }) => {
      const centre = tileCenter(map, placement.position);
      const spec = OBJECTS[placement.kind];
      const x = centre.x - spec.anchor.x;
      const y = centre.y - spec.anchor.y;

      return x < left + width &&
        y < top + height &&
        x + spec.size.width > left &&
        y + spec.size.height > top;
    });
  }

  private paintChunkTiles(
    ctx: CanvasRenderingContext2D,
    col: number,
    row: number,
    width: number,
    height: number,
    layer: StaticLayer,
  ): void {
    const { map } = this.plan;
    const outdoors = !("exitTile" in map);
    // Diagonal edges and building blocks read the whole map, so a chunk
    // boundary can't interrupt a diagonal.
    const street: StreetMap | undefined = outdoors
      ? {
          ground: map.layers.ground,
          buildingBlocks: "buildingBlocks" in map ? map.buildingBlocks : undefined,
        }
      : undefined;

    for (let y = row; y < row + height / map.tileHeight; y += 1) {
      for (let x = col; x < col + width / map.tileWidth; x += 1) {
        const tile = map.layers.ground[y][x] as TileId;
        const exposedSouth = !structural(map.layers.ground[y + 1]?.[x]);
        const occupied = this.occupied.has(y * map.width + x);

        if (layer === "canopy" && structural(tile) && occupied) continue;

        // Read the complete map so edges continue across texture boundaries.
        const joins = (nx: number, ny: number): boolean => {
          const neighbour = map.layers.ground[ny]?.[nx];

          if (asphalt(tile)) return asphalt(neighbour);
          if (railway(tile)) return railway(neighbour);

          if (!structural(neighbour)) return false;
          if (layer !== "canopy") return true;

          return structural(map.layers.ground[ny + 1]?.[nx]) &&
            !this.occupied.has(ny * map.width + nx);
        };

        const cell = !outdoors
          ? interiorCell(map, x, y, occupied)
          : structural(tile) || asphalt(tile) || railway(tile)
            ? {
                north: joins(x, y - 1),
                east: joins(x + 1, y),
                south: joins(x, y + 1),
                west: joins(x - 1, y),
                occupied,
                counter: false,
              }
            : undefined;

        ctx.save();

        ctx.translate(
          artPx((x - col) * map.tileWidth),
          artPx((y - row) * map.tileHeight),
        );

        ctx.beginPath();
        ctx.rect(0, 0, artPx(map.tileWidth), artPx(map.tileHeight));
        ctx.clip();

        paintTile(
          ctx,
          tile,
          layer,
          x,
          y,
          outdoors,
          exposedSouth,
          cell,
          street,
        );

        ctx.restore();
      }
    }
  }

  private paintVisual(
    ctx: CanvasRenderingContext2D,
    pass: VisualPass,
  ): void {
    const { visual, placement, foreground } = pass;
    const { map } = this.plan;

    if (
      visual.kind === "sprite" &&
      this.scene.textures.exists(visual.atlas) &&
      this.scene.textures.get(visual.atlas).has(visual.frame)
    ) {
      const frame = this.scene.textures.getFrame(visual.atlas, visual.frame);

      if (frame && !frame.rotated) {
        const source = frame.source.image as CanvasImageSource;

        ctx.drawImage(
          source,
          frame.cutX,
          frame.cutY,
          frame.cutWidth,
          frame.cutHeight,
          artPx(frame.x),
          artPx(frame.y),
          artPx(frame.cutWidth),
          artPx(frame.cutHeight),
        );

        return;
      }
    }

    const kind = visual.kind === "placeholder" ? visual.id : placement.kind;

    if ("exitTile" in map && !foreground) {
      const { tileX, tileY } = placement.position;
      const tile = map.layers.ground[tileY][tileX] as TileId;

      const cell = interiorCell(
        map,
        tileX,
        tileY,
        this.occupied.has(tileY * map.width + tileX),
      );

      const prop = interiorPropFor(
        kind,
        tile,
        cell,
        hash(placement.entityId ?? ""),
      );

      if (prop) {
        paintInteriorProp(ctx, prop);
        return;
      }

      paintObject(ctx, kind, false, cell);
      return;
    }

    paintObject(ctx, kind, foreground);
  }

  private createResidents(): void {
    for (const anchor of this.plan.residents) {
      const seed = hash(anchor.id);
      const reading = anchor.id.split("-").includes("reader");
      const key = `${this.prefix}-resident-${seed}-${reading ? 1 : 0}`;

      if (!this.ownedTextures.has(key)) {
        const texture = this.createTexture(key, 32, 40);
        const ctx = texture.getContext();

        ctx.imageSmoothingEnabled = false;
        paintResident(ctx, seed, reading);
        texture.refresh();
      }

      const centre = tileCenter(this.plan.map, anchor.position);

      const image = this.scene.add.image(centre.x, centre.y, key)
        .setDisplaySize(CHARACTER_WIDTH, CHARACTER_HEIGHT)
        .setDepth(characterDepth(
          centre.y + CHARACTER_FEET_OFFSET,
          this.heightPx,
        ));

      this.residents.push({ image });
    }
  }

  private createLabels(): void {
    const { map } = this.plan;

    for (const placement of this.plan.objects) {
      if (placement.kind !== "fountain") continue;

      const centre = tileCenter(map, placement.position);
      const spec = OBJECTS.fountain;
      const left = centre.x - spec.anchor.x;
      const top = centre.y - spec.anchor.y;

      this.fountains.push({
        left,
        top,
        right: left + spec.size.width,
        bottom: top + spec.size.height,
      });
    }

    const label = (
      x: number,
      y: number,
      text: string,
      accent: boolean,
      anchorY: number,
      roof?: Bounds,
    ) => {
      const object = this.scene.add.text(x, y, text, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "10px",
        fontStyle: "bold",
        color: accent ? "#fff9db" : "#f9f6e9",
        backgroundColor: accent ? "#12684e" : "#293b38",
        padding: { x: 4, y: 2 },
        resolution: 2,
        align: "center",
      }).setOrigin(0.5, 1).setDepth(DEPTH.labels);

      if (roof) {
        const fit = roofLabel(
          roof, map.tileWidth, map.tileHeight, object.width, object.height,
        );
        object.setScale(fit.scale);
        object.setPosition(fit.x, fit.y);
        object.setVisible(false);
        this.labels.push({
          object,
          anchorX: fit.x,
          anchorY: fit.y,
          aboveY: fit.y,
          preferBelow: false,
          roof,
        });
        return;
      }

      let aboveY = y;
      let preferBelow = false;

      for (const fountain of this.fountains) {
        if (!overlapsFountain(
          x,
          aboveY,
          object.width / 2,
          object.height,
          fountain,
        )) continue;

        // A venue immediately south of a fountain prefers its label
        // below the venue. Other overlaps clear the upper rim.
        if (anchorY >= fountain.bottom) {
          preferBelow = true;
        } else {
          aboveY = fountain.top - LABEL_GAP;
        }
      }

      this.labels.push({
        object,
        anchorX: x,
        anchorY,
        aboveY,
        preferBelow,
      });

      // The first valid camera view determines the initial placement.
      object.setVisible(false);
    };

    const byEntity = new Map<string, Placement>();

    for (const placement of this.plan.objects) {
      if (placement.entityId) {
        byEntity.set(placement.entityId, placement);
      }
    }

    const buildingLabels = new Set<string>();
    const street: StreetMap = {
      ground: map.layers.ground,
      buildingBlocks: "buildingBlocks" in map ? map.buildingBlocks : undefined,
    };

    for (const anchor of map.entities) {
      const { x, y } = tileCenter(map, anchor.position);

      if (anchor.interiorMapId) {
        const name = buildingName(anchor);
        if ("exitTile" in map) {
          label(x, y - 25, name, false, y);
          continue;
        }

        // Authored blocks with a real roof (two rows or more) carry their
        // name on the roof. Everything else keeps the usual plaque.
        const { tileX, tileY } = anchor.position;
        const roof =
          blockAt(street.buildingBlocks, tileX, tileY) ??
          blockAt(street.buildingBlocks, tileX, tileY - 1);
        if (!roof || roof[1] === roof[3]) {
          label(x, y - 25, name, false, y);
          continue;
        }

        const key = [...roof, name].join("/");
        if (buildingLabels.has(key)) continue;
        buildingLabels.add(key);

        label(x, y, name, false, y, roof);
        continue;
      }

      const venue = venueFor(anchor.id);

      if (venue) {
        const placement = byEntity.get(anchor.id);
        const offset = placement
          ? OBJECTS[placement.kind].anchor.y
          : 17;

        label(x, y - offset - 2, venue.mode.name, true, y);
      }
    }

    if ("exitTile" in map) {
      const stairs = map.staircases ?? [];

      if (!stairs.some((stair) =>
        stair.tileX === map.exitTile.tileX &&
        stair.tileY === map.exitTile.tileY,
      )) {
        const { x, y } = tileCenter(map, map.exitTile);
        label(x, y - 16, "exit", true, y);
      }

      for (const stair of stairs) {
        const { x, y } = tileCenter(map, stair);

        label(
          x,
          y - 16,
          stair.label?.startsWith("Up") ? "↑" : "↓",
          true,
          y,
        );
      }
    }
  }

  private layoutLabels(): void {
    if (this.destroyed) return;

    const view = this.scene.cameras.main.worldView;
    const { map } = this.plan;

    // Labels must fit in both the camera and the authored world.
    // Use exact world coordinates, independently of chunk culling.
    const left = Math.max(0, view.x);
    const top = Math.max(0, view.y);
    const right = Math.min(
      map.width * map.tileWidth,
      view.x + view.width,
    );
    const bottom = Math.min(
      this.heightPx,
      view.y + view.height,
    );

    if (
      left === this.lastLabelLeft &&
      top === this.lastLabelTop &&
      right === this.lastLabelRight &&
      bottom === this.lastLabelBottom
    ) return;

    this.lastLabelLeft = left;
    this.lastLabelTop = top;
    this.lastLabelRight = right;
    this.lastLabelBottom = bottom;

    const availableWidth = right - left - LABEL_GAP * 2;
    const availableHeight = bottom - top - LABEL_GAP * 2;

    for (const label of this.labels) {
      const { object, anchorX, anchorY, aboveY, preferBelow } = label;

      if (label.roof) {
        // A camera edge may hide a plaque, but must never move it
        // off its roof and onto a nearby walkable tile.
        const halfWidth = object.width * object.scaleX / 2;
        const height = object.height * object.scaleY;
        const visible =
          anchorX - halfWidth >= left &&
          anchorX + halfWidth <= right &&
          anchorY - height >= top &&
          anchorY <= bottom;
        if (object.visible !== visible) object.setVisible(visible);
        continue;
      }

      // Cull by the original place, never by a previously clamped label.
      // This prevents distant names from collecting at the screen edges.
      if (
        availableWidth <= 0 ||
        availableHeight <= 0 ||
        anchorX + LABEL_ANCHOR_RADIUS <= left ||
        anchorX - LABEL_ANCHOR_RADIUS >= right ||
        anchorY + LABEL_ANCHOR_RADIUS <= top ||
        anchorY - LABEL_ANCHOR_RADIUS >= bottom
      ) {
        if (object.visible) object.setVisible(false);
        continue;
      }

      // Preserve the normal text size unless the entire viewport is
      // narrower or shorter than this particular label.
      const scale = Math.min(
        1,
        availableWidth / Math.max(1, object.width),
        availableHeight / Math.max(1, object.height),
      );

      if (object.scaleX !== scale || object.scaleY !== scale) {
        object.setScale(scale);
      }

      const halfWidth = object.width * scale / 2;
      const height = object.height * scale;

      // Text origin is bottom-centre, including its background padding.
      const minX = left + LABEL_GAP + halfWidth;
      const maxX = right - LABEL_GAP - halfWidth;
      const minY = top + LABEL_GAP + height;
      const maxY = bottom - LABEL_GAP;

      const centreX = clamp(anchorX, minX, maxX);
      const belowY =
        anchorY + LABEL_ANCHOR_RADIUS + LABEL_GAP + height;
      const sideY = clamp(anchorY + height / 2, minY, maxY);
      const sideOffset = LABEL_ANCHOR_RADIUS + LABEL_GAP + halfWidth;

      const preferredY = preferBelow ? belowY : aboveY;
      const alternateY = preferBelow ? aboveY : belowY;

      const fits = (x: number, y: number): boolean => {
        if (
          x < minX ||
          x > maxX ||
          y < minY ||
          y > maxY
        ) return false;

        for (const fountain of this.fountains) {
          if (overlapsFountain(
            x,
            y,
            halfWidth,
            height,
            fountain,
            LABEL_GAP,
          )) return false;
        }

        return true;
      };

      let labelX = centreX;
      let labelY = preferredY;

      if (fits(centreX, preferredY)) {
        // Keep the original placement whenever there is room.
      } else if (fits(centreX, alternateY)) {
        labelY = alternateY;
      } else if (fits(anchorX + sideOffset, sideY)) {
        // A fountain above and a camera edge below can block both
        // vertical placements. Keep the name beside its marker.
        labelX = anchorX + sideOffset;
      } else if (fits(anchorX - sideOffset, sideY)) {
        labelX = anchorX - sideOffset;
        labelY = sideY;
      } else {
        // Tight corners may require a partial shift toward the anchor.
        // Test the clamped position and nearby fountain boundaries.
        const clampedY = clamp(preferredY, minY, maxY);
        let bestDistance = Number.POSITIVE_INFINITY;

        const consider = (x: number, y: number): void => {
          if (!fits(x, y)) return;

          const dx = x - anchorX;
          const dy = y - height / 2 - anchorY;
          const distance = dx * dx + dy * dy;

          if (distance < bestDistance) {
            bestDistance = distance;
            labelX = x;
            labelY = y;
          }
        };

        consider(centreX, clampedY);
        consider(centreX, clamp(alternateY, minY, maxY));
        consider(minX, sideY);
        consider(maxX, sideY);

        for (const fountain of this.fountains) {
          consider(centreX, fountain.top - LABEL_GAP);
          consider(centreX, fountain.bottom + LABEL_GAP + height);
          consider(fountain.left - LABEL_GAP - halfWidth, sideY);
          consider(fountain.right + LABEL_GAP + halfWidth, sideY);
        }

        // An extremely small view can leave no unobstructed space.
        // Never render a clipped label or paint over the fountain.
        if (!Number.isFinite(bestDistance)) {
          if (object.visible) object.setVisible(false);
          continue;
        }
      }

      if (object.x !== labelX || object.y !== labelY) {
        object.setPosition(labelX, labelY);
      }

      if (!object.visible) object.setVisible(true);
    }
  }

  private update(): void {
    if (this.destroyed) return;

    if (this.player) {
      const depth = characterDepth(
        this.player.y + CHARACTER_FEET_OFFSET,
        this.heightPx,
      );

      if (this.player.depth !== depth) this.player.setDepth(depth);
    }

    const camera = this.scene.cameras.main;
    const view = camera.worldView;

    // Label placement follows individual camera pixels, even while the
    // broader chunk and resident culling bounds remain unchanged.
    this.layoutLabels();

    if (view.width <= 0 || view.height <= 0) return;

    const left = Math.floor(view.x / 16) * 16 - CULL_MARGIN;
    const top = Math.floor(view.y / 16) * 16 - CULL_MARGIN;
    const right = Math.ceil((view.x + view.width) / 16) * 16 + CULL_MARGIN;
    const bottom = Math.ceil((view.y + view.height) / 16) * 16 + CULL_MARGIN;

    const viewKey = `${left}:${top}:${right}:${bottom}:${this.reducedMotion}`;

    if (viewKey === this.lastView) return;
    this.lastView = viewKey;

    for (const chunk of this.chunks) {
      const visible =
        chunk.x < right &&
        chunk.y < bottom &&
        chunk.x + chunk.width > left &&
        chunk.y + chunk.height > top;

      if (chunk.image.visible !== visible) chunk.image.setVisible(visible);
    }

    for (const { image } of this.residents) {
      const visible =
        image.x + 12.8 >= left &&
        image.x - 12.8 <= right &&
        image.y + 16 >= top &&
        image.y - 16 <= bottom;

      if (image.visible !== visible) image.setVisible(visible);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    const events = this.scene.events;

    events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
    events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);

    this.scene.cameras.main?.off(
      Phaser.Cameras.Scene2D.Events.PRE_RENDER,
      this.layoutLabels,
      this,
    );

    for (const { image } of this.chunks) {
      if (image.scene) image.destroy();
    }

    for (const { image } of this.residents) {
      if (image.scene) image.destroy();
    }

    for (const { object } of this.labels) {
      if (object.scene) object.destroy();
    }

    for (const key of this.ownedTextures) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    }

    this.chunks.length = 0;
    this.residents.length = 0;
    this.labels.length = 0;
    this.fountains.length = 0;
    this.ownedTextures.clear();
    this.passes.clear();
    this.occupied.clear();
    this.player = null;
  }
}

export type WorldRenderer = {
  layered: boolean;
  createPlayer: (x: number, y: number) => Phaser.GameObjects.Image;
  setReducedMotion: (value: boolean) => void;
};

export function createWorldRenderer(
  scene: Phaser.Scene,
  map: WorldMap,
): WorldRenderer {
  const plan = buildWorldPlan(map, TOWN);

  if (plan.renderer === "layered") {
    const world = new LayeredWorld(scene, plan);

    try {
      world.build();

      return {
        layered: true,
        createPlayer: (x, y) => {
          const player = createLegacyPlayer(scene, x, y);
          world.attachPlayer(player);
          return player;
        },
        setReducedMotion: (value) => world.setReducedMotion(value),
      };
    } catch (error) {
      world.destroy();

      if (process.env.NODE_ENV === "development") {
        console.warn("Amble layered rendering unavailable", error);
      }
    }
  }

  drawLegacyGround(scene, map);
  drawLegacyAnchors(scene, map);

  return {
    layered: false,
    createPlayer: (x, y) => createLegacyPlayer(scene, x, y),
    setReducedMotion: () => undefined,
  };
}
