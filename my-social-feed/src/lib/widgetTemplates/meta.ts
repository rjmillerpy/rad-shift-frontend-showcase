// Category → emoji + description mappings used to label a rendered template.

export const CATEGORY_META: Record<string, { emoji: string; description: string }> = {
  game:             { emoji: "🎮", description: "Interactive game widget" },
  tool:             { emoji: "🛠", description: "Utility / productivity tool" },
  api_connector:    { emoji: "🌐", description: "Connect to external APIs" },
  display_modifier: { emoji: "🎨", description: "Transform and style content" },
  lambda:           { emoji: "⚡", description: "Serverless function handler" },
  visualization:    { emoji: "📊", description: "Data visualization widget" },
  social:           { emoji: "👥", description: "Social interaction component" },
  db_connector:     { emoji: "🗄", description: "Database query interface" },
};
