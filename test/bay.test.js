import test from "node:test";
import assert from "node:assert/strict";
import {sankey, sankeyLeft, sankeyRight, sankeyCenter, sankeyJustify, sankeyLinkHorizontal} from "../src/index.js";

// 配电间六台设备：炉 -> 灯 -> 闸 -> 池，炉 -> 泵 -> 井
// 流量：炉 14（8+6），灯 8，闸 8（收 8 送 5，少 3），池 5，泵 6，井 6
function graph() {
  return {
    nodes: ["炉", "灯", "闸", "池", "泵", "井"].map(name => ({name})),
    links: [
      {source: "炉", target: "灯", value: 8},
      {source: "灯", target: "闸", value: 8},
      {source: "闸", target: "池", value: 5},
      {source: "炉", target: "泵", value: 6},
      {source: "泵", target: "井", value: 6}
    ]
  };
}

// 板子横 0..160、竖 0..90；柱宽 10；每 1 份流量占 6 像素
function layout(align, iterations = 6) {
  return sankey()
      .nodeId(d => d.name)
      .nodeAlign(align)
      .nodeWidth(10)
      .nodePadding(6)
      .size([160, 90])
      .iterations(iterations)(graph());
}

const byName = g => new Map(g.nodes.map(n => [n.name, n]));
const linkOf = g => new Map(g.links.map(l => [`${l.source.name}->${l.target.name}`, l]));
const approx = (actual, expected, eps = 1e-4) =>
    assert.ok(Math.abs(actual - expected) <= eps, `${actual} !~= ${expected}`);
const round4 = x => Math.round(x * 1e4) / 1e4;

test("流量：炉 14=8+6；闸收 8 送 5，少 3", () => {
  const n = byName(layout(sankeyJustify));
  assert.equal(n.get("炉").value, 14);
  assert.equal(n.get("灯").value, 8);
  assert.equal(n.get("闸").value, 8);
  assert.equal(n.get("池").value, 5);
  assert.equal(n.get("泵").value, 6);
  assert.equal(n.get("井").value, 6);
  assert.equal(8 - 5, 3); // 闸少掉的 3 份
});

test("列距 50：四列左沿 0/50/100/150，右沿 10/60/110/160", () => {
  const n = byName(layout(sankeyJustify));
  assert.deepEqual([...n.values()].map(d => d.x0).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b),
      [0, 50, 100, 150]);
  assert.equal(160 - 10, 150);
  assert.equal(150 / 3, 50);
  for (const node of n.values()) assert.equal(node.x1 - node.x0, 10);
});

test("柱高按 6 像素/份：炉 84、灯闸 48、池 30、泵井 36", () => {
  const n = byName(layout(sankeyJustify));
  approx(n.get("炉").y1 - n.get("炉").y0, 84); // 14*6
  approx(n.get("灯").y1 - n.get("灯").y0, 48); // 8*6
  approx(n.get("闸").y1 - n.get("闸").y0, 48);
  approx(n.get("池").y1 - n.get("池").y0, 30); // 5*6
  approx(n.get("泵").y1 - n.get("泵").y0, 36); // 6*6
  approx(n.get("井").y1 - n.get("井").y0, 36);
});

test("两端对齐收紧后的六台坐标", () => {
  const n = byName(layout(sankeyJustify));
  const expect = {
    "炉": [0, 10, 2.5667, 86.5667],
    "灯": [50, 60, 0, 48],
    "闸": [100, 110, 0, 48],
    "池": [150, 160, 0, 30],
    "泵": [50, 60, 54, 90],
    "井": [150, 160, 53.9919, 89.9919]
  };
  for (const [name, [x0, x1, y0, y1]] of Object.entries(expect)) {
    const d = n.get(name);
    approx(d.x0, x0); approx(d.x1, x1); approx(d.y0, y0); approx(d.y1, y1);
  }
  // 井的底离 90 还差 0.0081，这一格不贴死 90 就停
  approx(90 - n.get("井").y1, 0.0081);
  assert.ok(n.get("井").y1 < 90);
  // 灯的底在竖 48，泵的顶在竖 54，中间空 6
  assert.equal(n.get("泵").y0 - n.get("灯").y1, 6);
});

test("带子宽度：48/48/30/36/36；闸下段空 18（=少掉的 3 份 *6）", () => {
  const g = layout(sankeyJustify);
  const l = linkOf(g);
  assert.equal(l.get("炉->灯").width, 48);
  assert.equal(l.get("灯->闸").width, 48);
  assert.equal(l.get("闸->池").width, 30);
  assert.equal(l.get("炉->泵").width, 36);
  assert.equal(l.get("泵->井").width, 36);
  // 闸高 48，送去池的带子只占上段 30，下段空 18
  assert.equal(48 - 30, 18);
  assert.equal(3 * 6, 18);
});

test("两端对齐的带子路径（控制点取两柱中点）", () => {
  const g = layout(sankeyJustify);
  const l = linkOf(g);
  const path = sankeyLinkHorizontal();
  assert.equal(path(l.get("炉->灯")),
      "M10,26.566670479560123C30,26.566670479560123,30,24,50,24");
  assert.equal(path(l.get("灯->闸")), "M60,24C80,24,80,24,100,24");
  assert.equal(path(l.get("闸->池")), "M110,15C130,15,130,15,150,15");
  // 中点：(10+50)/2=30，(60+100)/2=80，(110+150)/2=130，(60+150)/2=105
  assert.equal((10 + 50) / 2, 30);
  assert.equal((60 + 100) / 2, 80);
  assert.equal((110 + 150) / 2, 130);
  assert.equal((60 + 150) / 2, 105);
  assert.match(path(l.get("泵->井")), /^M60,72C105,72,105,71\.9918913018025,150,71\.9918913018025$/);
  // 四位写成 26.5667；截成 26.5666 会少 0.0001
  assert.equal(round4(l.get("炉->灯").y0), 26.5667);
  assert.equal((Math.floor(l.get("炉->灯").y0 * 1e4) / 1e4), 26.5666);
  approx(round4(l.get("炉->灯").y0) - Math.floor(l.get("炉->灯").y0 * 1e4) / 1e4, 0.0001);
});

test("还没收紧的那一版（iterations=0）", () => {
  const n = byName(layout(sankeyJustify, 0));
  approx(n.get("炉").y0, 3); approx(n.get("炉").y1, 87);
  approx(n.get("闸").y0, 21); approx(n.get("闸").y1, 69);
  approx(n.get("池").y0, 6); approx(n.get("池").y1, 36);
  approx(n.get("井").y0, 48); approx(n.get("井").y1, 84);
  // 收紧后炉顶 3 -> 2.5667（挪 0.4333）；井顶 48 -> 53.9919（挪 5.9919）
  const tight = byName(layout(sankeyJustify));
  approx(3 - tight.get("炉").y0, 0.4333);
  approx(tight.get("井").y0 - 48, 5.9919);
});

test("靠左：泵在横 50、井挪到横 100 和闸同列，炉顶 2.5714", () => {
  const n = byName(layout(sankeyLeft));
  approx(n.get("炉").y0, 2.5714);
  assert.equal(n.get("泵").x0, 50);
  assert.equal(n.get("井").x0, 100);
  assert.equal(n.get("井").x0, n.get("闸").x0);
  approx(n.get("泵").y0, 54); approx(n.get("泵").y1, 90);
  approx(n.get("井").y0, 54); approx(n.get("井").y1, 90);
  // 靠左与两端对齐的炉顶差 0.0047
  const justified = byName(layout(sankeyJustify));
  approx(n.get("炉").y0 - justified.get("炉").y0, 0.0047);
});

test("居中与靠左的六台坐标完全相同", () => {
  const a = layout(sankeyCenter);
  const b = layout(sankeyLeft);
  assert.equal(a.nodes.length, b.nodes.length);
  const na = byName(a), nb = byName(b);
  for (const name of ["炉", "灯", "闸", "池", "泵", "井"]) {
    assert.deepEqual([na.get(name).x0, na.get(name).x1, na.get(name).y0, na.get(name).y1],
        [nb.get(name).x0, nb.get(name).x1, nb.get(name).y0, nb.get(name).y1]);
  }
  assert.equal(na.get("泵").x0, 50);
  assert.equal(na.get("井").x0, 100);
});

test("靠右：泵挪到横 100 和闸同列，井留横 150，井底贴死 90", () => {
  const n = byName(layout(sankeyRight));
  assert.equal(n.get("泵").x0, 100);
  assert.equal(n.get("泵").x0, n.get("闸").x0);
  assert.equal(n.get("井").x0, 150);
  approx(n.get("泵").y0, 54); approx(n.get("泵").y1, 90);
  approx(n.get("井").y0, 54); assert.equal(n.get("井").y1, 90);
  approx(n.get("灯").y0, 0.5856); approx(n.get("灯").y1, 48.5856);
  approx(n.get("池").y0, 0.0096); approx(n.get("池").y1, 30.0096);
  approx(n.get("炉").y0, 3.6142); approx(n.get("炉").y1, 87.6142);
  // 挪列之后柱高还是 48/30/84/36
  approx(n.get("灯").y1 - n.get("灯").y0, 48);
  approx(n.get("池").y1 - n.get("池").y0, 30);
  approx(n.get("炉").y1 - n.get("炉").y0, 84);
  // 靠右井底贴住 90，两端对齐井底停在 89.9919（精确差 0.0081087，四位 0.0081）
  const justified = byName(layout(sankeyJustify));
  approx(justified.get("井").y1, 89.9919);
  approx(90 - justified.get("井").y1, 0.0081);
});
