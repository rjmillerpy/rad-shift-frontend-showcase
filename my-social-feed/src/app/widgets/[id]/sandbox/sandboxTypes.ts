/** Shapes the quarantine sandbox page reads, and the colours it shows them in. */

export interface NetworkEntry {
  type: string;
  url?: string;
  method?: string;
  headers?: Record<string, string>;
  message?: string;
  ts: number;
}

export interface BrowserConfig {
  browser: string;
  os: string;
  user_agent: string;
}

export interface TelemetryData {
  log: NetworkEntry[];
  timers: number;
  mutations: number;
  websockets: number;
  service_workers: number;
}

export interface AnalysisResult {
  total_requests: number;
  external_domains: string[];
  suspicious_domains: string[];
  websocket_connections: number;
  service_workers: number;
  timer_count: number;
  risk_level: "low" | "medium" | "high";
  risk_reasons: string[];
  warnings: string[];
}

export const logColors: Record<string, string> = {
  fetch: "#3498db", xhr: "#2ecc71", websocket: "#e74c3c", warning: "#f39c12", kill_switch: "#c0392b", service_worker: "#e74c3c",
};

export const riskColors: Record<string, string> = {
  low: "#27ae60",
  medium: "#f39c12",
  high: "#c0392b",
};
