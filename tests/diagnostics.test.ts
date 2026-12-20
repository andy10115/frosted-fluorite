import assert from "node:assert/strict";
import test from "node:test";
import { diagnosticCss, LifecycleTrace, routeCategory } from "../src/theme/diagnostics";

test("navigation reports classify paths without retaining identifiers", () => {
  const trace = new LifecycleTrace();
  trace.route("/library/home");
  trace.route("/library/app/123456789");
  trace.route("/library/collection/secret-name/123456789");
  trace.route("/settings/wifi");
  assert.equal(routeCategory("/library/app/123456789"), "game-detail");
  assert.equal(trace.report().lastRoute, "settings");
  assert.doesNotMatch(JSON.stringify(trace.report()), /123456789|secret-name|\/settings\/wifi/);
  assert.deepEqual(
    trace.report().events.map((e) => e.scope),
    ["home", "game-detail", "game-detail", "settings"],
  );
});

test("trace storage remains bounded and records total event counts", () => {
  const trace = new LifecycleTrace();
  for (let i = 0; i < 1000; i++) trace.mark("css-write", "main", i);
  assert.equal(trace.report().counts["css-write"], 1000);
  assert.equal(trace.report().events.length, 160);
  assert.equal(trace.report().events.at(-1)?.count, 999);
});

test("backdrop diagnostic changes only our filter declarations, never default CSS", () => {
  const css =
    "html{backdrop-filter:blur(16px)!important;-webkit-backdrop-filter: blur(16px);color:red}div{filter:drop-shadow(0 0 1px black)}";
  assert.equal(diagnosticCss(css, "normal"), css);
  assert.equal(diagnosticCss(css, "no-palette"), css);
  assert.equal(
    diagnosticCss(css, "no-backdrops"),
    "html{backdrop-filter:none!important;-webkit-backdrop-filter: none;color:red}div{filter:drop-shadow(0 0 1px black)}",
  );
});
