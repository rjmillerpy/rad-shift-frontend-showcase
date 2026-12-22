import * as Phaser from "phaser";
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
/** Each chunk repeats its last row and column under the next one, so no seam shows at fractional zoom. */
const CHUNK_OVERLAP_PX = 1;
const CULL_MARGIN = 64;
const LABEL_GAP = 4;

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
  halfWidth: number;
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

export class LayeredWorld {
  private readonly prefix = `amble-world-${instanceNumber++}`;
  private readonly ownedTextures = new Set<string>();
  private readonly chunks: Chunk[] = [];
  private readonly residents: Actor[] = [];
  private readonly labels: Label[] = [];
  private readonly passes = new Map<StaticLayer, VisualPass[]>();
  private readonly heightPx: number;
  private readonly occupied = new Set<number>();

  private player: Phaser.GameObjects.Image | null = null;
  private reducedMotion = false;
  private destroyed = false;
  private lastView = "";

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

    const texture = this.createTexture(
      key,
      width + CHUNK_OVERLAP_PX,
      height + CHUNK_OVERLAP_PX,
    );

    const ctx = texture.getContext();
    ctx.imageSmoothingEnabled = false;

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
        ctx.translate(left - x, top - y);
        ctx.beginPath();
        ctx.rect(0, 0, spec.size.width, spec.size.height);
        ctx.clip();

        this.paintVisual(ctx, pass);
        ctx.restore();
      }
    }

    const canvas = texture.getSourceImage() as HTMLCanvasElement;

    ctx.drawImage(
      canvas,
      width - 1, 0, 1, height,
      width, 0, CHUNK_OVERLAP_PX, height,
    );

    ctx.drawImage(
      canvas,
      0, height - 1, width + CHUNK_OVERLAP_PX, 1,
      0, height, width + CHUNK_OVERLAP_PX, CHUNK_OVERLAP_PX,
    );

    texture.refresh();

    const image = this.scene.add.image(x, y, key)
      .setOrigin(0, 0)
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

    for (let y = row; y < row + height / map.tileHeight; y += 1) {
      for (let x = col; x < col + width / map.tileWidth; x += 1) {
        const tile = map.layers.ground[y][x] as TileId;
        const exposedSouth = !structural(map.layers.ground[y + 1]?.[x]);
        const occupied = this.occupied.has(y * map.width + x);

        if (layer === "canopy" && structural(tile) && occupied) continue;

        ctx.save();

        ctx.translate(
          (x - col) * map.tileWidth,
          (y - row) * map.tileHeight,
        );

        ctx.beginPath();
        ctx.rect(0, 0, map.tileWidth, map.tileHeight);
        ctx.clip();

        paintTile(
          ctx,
          tile,
          layer,
          x,
          y,
          outdoors,
          exposedSouth,
          outdoors ? undefined : interiorCell(map, x, y, occupied),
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
          frame.x,
          frame.y,
          frame.cutWidth,
          frame.cutHeight,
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

    const fountains: ArtBounds[] = this.plan.objects
      .filter((placement) => placement.kind === "fountain")
      .map((placement) => {
        const centre = tileCenter(map, placement.position);
        const spec = OBJECTS.fountain;
        const left = centre.x - spec.anchor.x;
        const top = centre.y - spec.anchor.y;

        return {
          left,
          top,
          right: left + spec.size.width,
          bottom: top + spec.size.height,
        };
      });

    const label = (
      x: number,
      y: number,
      text: string,
      accent: boolean,
      anchorY: number,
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

      const halfWidth = object.width / 2;
      let labelX = x;
      let labelY = y;

      for (const fountain of fountains) {
        if (
          labelX + halfWidth <= fountain.left ||
          labelX - halfWidth >= fountain.right ||
          labelY <= fountain.top ||
          labelY - object.height >= fountain.bottom
        ) continue;

        // A venue immediately south of a fountain keeps its label
        // below the venue. All other overlaps clear the upper rim.
        labelY = anchorY >= fountain.bottom
          ? Math.max(
              fountain.bottom + LABEL_GAP + object.height,
              anchorY + 16 + LABEL_GAP + object.height,
            )
          : fountain.top - LABEL_GAP;
      }

      if ("exitTile" in map) {
        const width = map.width * map.tileWidth;
        const height = map.height * map.tileHeight;

        labelX = Math.max(
          halfWidth + LABEL_GAP,
          Math.min(width - halfWidth - LABEL_GAP, labelX),
        );

        if (labelY - object.height < LABEL_GAP) {
          labelY = anchorY + 16 + LABEL_GAP + object.height;
        }

        labelY = Math.max(
          object.height + LABEL_GAP,
          Math.min(height - LABEL_GAP, labelY),
        );
      }

      if (labelX !== x || labelY !== y) {
        object.setPosition(labelX, labelY);
      }

      this.labels.push({ object, halfWidth });
    };

    const byEntity = new Map<string, Placement>();

    for (const placement of this.plan.objects) {
      if (placement.entityId) {
        byEntity.set(placement.entityId, placement);
      }
    }

    for (const anchor of map.entities) {
      const { x, y } = tileCenter(map, anchor.position);

      if (anchor.interiorMapId) {
        label(x, y - 25, buildingName(anchor), false, y);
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
        label(x, y - 16, "Exit", true, y);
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

    for (const { object, halfWidth } of this.labels) {
      const visible =
        object.x + halfWidth >= left &&
        object.x - halfWidth <= right &&
        object.y >= top &&
        object.y - object.height <= bottom;

      if (object.visible !== visible) object.setVisible(visible);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;

    const events = this.scene.events;

    events.off(Phaser.Scenes.Events.POST_UPDATE, this.update, this);
    events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);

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
