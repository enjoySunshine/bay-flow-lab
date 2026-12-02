import test from "node:test";
import assert from "node:assert/strict";
import {sankey} from "../src/index.js";

test("defaults", () => {
  const s = sankey();
  assert.equal(s.nodeWidth(), 24);
  assert.equal(s.nodePadding(), 8);
  assert.equal(s.iterations(), 6);
  assert.deepEqual(s.extent(), [[0, 0], [1, 1]]);
  assert.deepEqual(s.size(), [1, 1]);
});

test("one ribbon uses the node width", () => {
  const g = sankey().nodeId((d) => d.name)({
    nodes: [{name: "a"}, {name: "b"}],
    links: [{source: "a", target: "b", value: 4}]
  });
  assert.equal(g.nodes[0].value, 4);
  assert.equal(g.nodes[1].value, 4);
  assert.equal(g.nodes[0].x1 - g.nodes[0].x0, 24);
  assert.equal(g.links[0].width, g.nodes[0].y1 - g.nodes[0].y0);
});

test("a loop does not lay out", () => {
  assert.throws(() => sankey().nodeId((d) => d.name)({
    nodes: [{name: "a"}, {name: "b"}],
    links: [
      {source: "a", target: "b", value: 1},
      {source: "b", target: "a", value: 1}
    ]
  }), /circular link/);
});
