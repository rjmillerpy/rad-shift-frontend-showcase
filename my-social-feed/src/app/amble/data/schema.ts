import { z } from "zod";

// Newer avatar options (2026-12-22): optional, so avatars saved before load as they were.
const OptionalAvatarAttributeSchema = z.string().min(1).max(32).optional();

export const AvatarHalfSchema = z.object({
  gender: z.enum(["boy", "girl"]),
  skin_tone: z.string().min(1).max(32),
  hairstyle: z.string().min(1).max(32),
  clothing: z.string().min(1).max(32),
  hair_color: OptionalAvatarAttributeSchema,
  clothing_color: OptionalAvatarAttributeSchema,
  eye_color: OptionalAvatarAttributeSchema,
  accessory: OptionalAvatarAttributeSchema,
  facial_hair: OptionalAvatarAttributeSchema,
});
export type AvatarHalf = z.infer<typeof AvatarHalfSchema>;

export const AvatarSchema = z.object({
  left: AvatarHalfSchema,
  right: AvatarHalfSchema,
});
export type Avatar = z.infer<typeof AvatarSchema>;

export const AvatarResponseSchema = z.object({
  avatar: AvatarSchema.nullable(),
  exists: z.boolean(),
});
export type AvatarResponse = z.infer<typeof AvatarResponseSchema>;

export const AvatarUpdateRequestSchema = z.object({
  avatar: AvatarSchema,
});
export type AvatarUpdateRequest = z.infer<typeof AvatarUpdateRequestSchema>;

export const EntityTypeSchema = z.enum(["npc", "sign", "building", "object"]);
export type EntityType = z.infer<typeof EntityTypeSchema>;

export const TilePositionSchema = z.object({
  tileX: z.number().int(),
  tileY: z.number().int(),
});
export type TilePosition = z.infer<typeof TilePositionSchema>;

const PersistentIdentityBindingSchema = z.object({
  kind: z.literal("persistent-identity"),
  usernames: z.array(z.string()).min(1),
  weight: z.number().min(0).max(1),
});

const CategoryBindingSchema = z.object({
  kind: z.literal("category"),
  categories: z.array(z.string()).min(1),
  weight: z.number().min(0).max(1),
});

type EntityBindingType =
  | z.infer<typeof PersistentIdentityBindingSchema>
  | z.infer<typeof CategoryBindingSchema>
  | { kind: "blended"; parts: EntityBindingType[] };

export const EntityBindingSchema: z.ZodType<EntityBindingType> = z.lazy(() =>
  z.union([
    PersistentIdentityBindingSchema,
    CategoryBindingSchema,
    z.object({
      kind: z.literal("blended"),
      parts: z.array(EntityBindingSchema).min(1),
    }),
  ]),
);
export type EntityBinding = EntityBindingType;

const DialogueOverridesSchema = z.object({
  greeting: z.string().optional(),
  emptyState: z.string().optional(),
  closing: z.string().optional(),
});

export const EntityAnchorSchema = z.object({
  id: z.string().min(1),
  contentId: z.string().min(1).optional(),
  type: EntityTypeSchema,
  position: TilePositionSchema,
  facingHint: z.enum(["north", "south", "east", "west"]).optional(),
  interiorMapId: z.string().min(1).optional(),
});
export type EntityAnchor = z.infer<typeof EntityAnchorSchema>;

export const EntityConfigSchema = EntityAnchorSchema.extend({
  binding: EntityBindingSchema,
  dialogueOverrides: DialogueOverridesSchema.optional(),
});
export type EntityConfig = z.infer<typeof EntityConfigSchema>;

const AiLabelSchema = z.enum(["author", "content_credentials", "moderator"]);

const CommunityNoteSchema = z.object({
  id: z.number().int(),
  text: z.string(),
  source_url: z.string().nullable(),
});

const QuotedPostSchema = z.object({
  id: z.number().int(),
  username: z.string(),
  text: z.string(),
  content_warning: z.string().nullish(),
  ai_label: AiLabelSchema.nullish(),
});

const MediaMetadataSchema = z.object({
  duration_seconds: z.number().nullish(),
  bitrate: z.number().nullish(),
  sample_rate: z.number().nullish(),
  dimensions: z.object({
    width: z.number(),
    height: z.number(),
  }).nullish(),
  format: z.string().optional(),
  type: z.enum(["audio", "video"]).optional(),
});

const PostMetadataSchema = z.object({
  tags: z.array(z.string()).optional(),
  tagged_users: z.array(z.string()).optional(),
  location: z.string().optional(),
  source: z.object({
    platform: z.string(),
    name: z.string(),
    url: z.string().nullish(),
    label: z.string(),
  }).optional(),
  link_card: z.object({
    url: z.string(),
    title: z.string().nullish(),
    image: z.string().nullish(),
    hostname: z.string().nullish(),
    is_video: z.boolean().optional(),
  }).optional(),
});

const WidgetSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  icon_emoji: z.string().nullable(),
  width: z.number().positive(),
  height: z.number().positive(),
});

const CountSchema = z.number().int().nonnegative();

/**
 * The entity endpoint uses author rather than username. Keep optional
 * feed fields when supplied without requiring older responses to include
 * every media or engagement field.
 */
export const AmblePostSchema = z.object({
  id: z.number().int(),
  author: z.string().min(1),
  text: z.string(),
  unix_timestamp: z.number().int(),

  likes: CountSchema.default(0),
  reposts: CountSchema.default(0),
  saves: CountSchema.default(0),
  shares: CountSchema.optional(),
  laughs: CountSchema.optional(),
  replies_count: CountSchema.optional(),
  quotes_count: CountSchema.optional(),
  slop_count: CountSchema.optional(),

  liked_by_me: z.boolean().default(false),
  reposted_by_me: z.boolean().default(false),
  saved_by_me: z.boolean().optional(),
  laughed_by_me: z.boolean().optional(),

  is_me: z.boolean().optional(),
  automated: z.boolean().optional(),
  profile_picture_url: z.string().nullish(),

  content_warning: z.string().nullish(),
  ai_label: AiLabelSchema.nullish(),
  community_note: CommunityNoteSchema.nullish(),

  image_url: z.string().nullish(),
  image_urls: z.array(z.string()).optional(),
  video_url: z.string().nullish(),
  audio_url: z.string().nullish(),
  document_urls: z.array(z.string()).nullish(),
  media_metadata: MediaMetadataSchema.nullish(),
  post_metadata: PostMetadataSchema.optional(),
  quoted_post: QuotedPostSchema.nullish(),
  quote_unavailable: z.boolean().optional(),
  parent_post_id: z.number().int().nullish(),
  widget: WidgetSchema.nullish(),
});

export type AmblePost = z.infer<typeof AmblePostSchema>;

export const AmbleContentResponseSchema = z.object({
  entity_id: z.string(),
  posts: z.array(AmblePostSchema),
  next_cursor: z.string().min(1).nullable(),
  empty: z.boolean(),
}).refine(
  (response) => response.empty === (response.posts.length === 0),
  { message: "The empty flag disagrees with the returned posts" },
);

export type AmbleContentResponse = z.infer<typeof AmbleContentResponseSchema>;

const CameraBoundsSchema = z.object({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
});

const TileGridSchema = z.array(
  z.array(z.number().int().nonnegative()).min(1),
).min(1);

const CollisionGridSchema = z.array(
  z.array(z.union([z.literal(0), z.literal(1)])).min(1),
).min(1);

export const MapLayersSchema = z.object({
  ground: TileGridSchema,
  collision: CollisionGridSchema,
  decoration: TileGridSchema.optional(),
});
export type MapLayers = z.infer<typeof MapLayersSchema>;

const StaircaseSchema = z.object({
  tileX: z.number().int(),
  tileY: z.number().int(),
  targetMapId: z.string().min(1),
  targetTileX: z.number().int(),
  targetTileY: z.number().int(),
  targetFacing: z.enum(["north", "south", "east", "west"]).default("north"),
  label: z.string().min(1).optional(),
});
export type Staircase = z.infer<typeof StaircaseSchema>;

export const InteriorMapSchema = z.object({
  id: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  tileWidth: z.number().int().positive(),
  tileHeight: z.number().int().positive(),
  cameraBounds: CameraBoundsSchema,
  layers: MapLayersSchema,
  entities: z.array(EntityAnchorSchema),
  exitTile: TilePositionSchema,
  entryFacing: z.enum(["north", "south", "east", "west"]).default("north"),
  staircases: z.array(StaircaseSchema).default([]),
});
export type InteriorMap = z.infer<typeof InteriorMapSchema>;

export const MapManifestSchema = z.object({
  id: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  tileWidth: z.number().int().positive(),
  tileHeight: z.number().int().positive(),
  tilesetRefs: z.array(z.string()).default([]),
  cameraBounds: CameraBoundsSchema,
  layers: MapLayersSchema,
  entities: z.array(EntityAnchorSchema),
  /** Building footprints along diagonal streets, as [west, north, east, south]
   *  tile bounds. Each is drawn as one block: roof above, façade below. */
  buildingBlocks: z.array(z.tuple([
    z.number().int(), z.number().int(), z.number().int(), z.number().int(),
  ])).optional(),
});
export type MapManifest = z.infer<typeof MapManifestSchema>;
