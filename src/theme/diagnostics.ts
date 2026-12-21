// Bounded, session-local diagnostics. No continuous animation-frame loop,
// raw URLs, game titles, identifiers, or script source text.
export type DiagnosticMode =
  | "normal"
  | "legacy-frost"
  | "no-palette"
  | "no-keepalive"
  | "fast-keepalive"
  | "no-global-watchers"
  | "no-backdrops"
  | "visible-scrims"
  | "overlay-only"
  | "content-frost"
  | "clean-css-only";

// A zero-radius filter is still a backdrop-filter. For this explicit test
// mode only, replace our own filter declarations with the CSS keyword none.
// Preserve the priority and all normal-mode CSS byte-for-byte.
export function diagnosticCss(css: string, mode: DiagnosticMode): string {
  if (mode !== "no-backdrops" && mode !== "content-frost") return css;
  return css.replace(
    /((?:-webkit-)?backdrop-filter:\s*)[^;{}]+/g,
    (declaration, prefix: string) =>
      prefix + "none" + (/!important\s*$/.test(declaration) ? "!important" : ""),
  );
}
export type TraceKind =
  | "route"
  | "attach"
  | "detach"
  | "css-write"
  | "css-reattach"
  | "palette-write"
  | "palette-restore"
  | "detail-enter"
  | "detail-exit"
  | "detail-cloud-attach"
  | "detail-cloud-detach"
  | "mode"
  | "slow-frame"
  | "slow-task";
type TraceEntry = {
  ms: number;
  event: TraceKind;
  scope?: string;
  count?: number;
  duration?: number;
  renderMs?: number;
  afterStyleLayoutStartMs?: number;
  forcedStyleLayoutMs?: number;
};
const LIMIT = 160;
const round = (n: number) => Math.round(n * 10) / 10;

export function routeCategory(path: unknown): string {
  if (typeof path !== "string") return "unknown";
  if (/^\/library\/home\/?$/.test(path)) return "home";
  if (/^\/library\/(?:app\/\d+|collection\/[^/]+\/\d+)\/?$/.test(path)) return "game-detail";
  if (path.startsWith("/library/")) return "library";
  if (path.startsWith("/settings/") || path === "/settings") return "settings";
  if (path.startsWith("/game") || path.startsWith("/launch")) return "game-or-launch";
  return "other";
}

export class LifecycleTrace {
  private history: TraceEntry[] = [];
  private slowFrames: TraceEntry[] = [];
  private counts: Partial<Record<TraceKind, number>> = {};
  private frameObserver?: PerformanceObserver;
  private observedDocument?: Document;
  private frameAPI: string = "unavailable";
  private started = Date.now();
  private lastRoute = "";

  mark(event: TraceKind, scope?: string, count?: number, duration?: number): void {
    this.push({
      ms: Date.now() - this.started,
      event,
      scope,
      count,
      duration: duration === undefined ? undefined : round(duration),
    });
  }
  route(path: unknown): void {
    const category = routeCategory(path);
    // Do not retain the app identifier, even if navigating between game pages.
    this.lastRoute = category;
    this.mark("route", category);
  }
  private push(entry: TraceEntry): void {
    this.counts[entry.event] = (this.counts[entry.event] ?? 0) + 1;
    const ring =
      entry.event === "slow-frame" || entry.event === "slow-task" ? this.slowFrames : this.history;
    ring.push(entry);
    if (ring.length > LIMIT) ring.shift();
  }
  // Long Animation Frames include browser rendering after JavaScript yields.
  // Older Steam CEF builds may offer only longtask; never create a polling loop.
  observe(doc: Document): void {
    if (this.observedDocument === doc) return;
    this.disconnect();
    this.observedDocument = doc;
    const win = doc.defaultView;
    const Observer = win?.PerformanceObserver;
    const supported = Observer?.supportedEntryTypes ?? [];
    const type = supported.includes("long-animation-frame")
      ? "long-animation-frame"
      : supported.includes("longtask")
        ? "longtask"
        : undefined;
    if (!Observer || !type || !win) return;
    const origin = win.performance.timeOrigin;
    try {
      this.frameObserver = new Observer((list) => {
        if (this.observedDocument !== doc) return;
        for (const entry of list.getEntries()) {
          const frame = entry as PerformanceEntry & {
            renderStart?: number;
            styleAndLayoutStart?: number;
            scripts?: Array<{ forcedStyleAndLayoutDuration?: number }>;
          };
          const end = frame.startTime + frame.duration;
          this.push({
            ms: round(origin + frame.startTime - this.started),
            event: type === "long-animation-frame" ? "slow-frame" : "slow-task",
            duration: round(frame.duration),
            renderMs: frame.renderStart ? round(Math.max(0, end - frame.renderStart)) : undefined,
            afterStyleLayoutStartMs: frame.styleAndLayoutStart
              ? round(Math.max(0, end - frame.styleAndLayoutStart))
              : undefined,
            forcedStyleLayoutMs: frame.scripts
              ? round(
                  frame.scripts.reduce(
                    (total, script) => total + (script.forcedStyleAndLayoutDuration ?? 0),
                    0,
                  ),
                )
              : undefined,
          });
        }
      });
      this.frameObserver.observe({ type, buffered: false });
      this.frameAPI = type;
    } catch {
      this.disconnect();
    }
  }
  disconnect(): void {
    this.frameObserver?.disconnect();
    this.frameObserver = undefined;
    this.observedDocument = undefined;
    this.frameAPI = "unavailable";
  }
  report() {
    return {
      startedAt: new Date(this.started).toISOString(),
      frameAPI: this.frameAPI,
      lastRoute: this.lastRoute,
      counts: { ...this.counts },
      events: [...this.history, ...this.slowFrames].sort((a, b) => a.ms - b.ms),
    };
  }
}
