import assert from "node:assert/strict";
import test from "node:test";
import { projection } from "../lib/city";
import { zoomPreview } from "../lib/zoomPreview";

test("zoom preview maintains ground alignment and avoids a simplified redraw inside the cached view", () => {
  const from = {
    cx: 650,
    cy: 310,
    k: 1,
    x: 0,
    y: 0,
    rot: -0.3,
    pitch: 0.89,
    focal: 1080,
  };
  const source = { width: 1800, height: 1080 } as HTMLCanvasElement;
  for (const k of [1.28, 1, 0.78]) {
    const to = { ...from, k, x: k === 1 ? 0 : 4 };
    const point: [number, number] = [190, 120];
    const [x, y] = projection(to)(point);
    const [oldX, oldY] = projection(from)(point);
    let sampled = false,
      edges = false;
    const ctx = {
      setTransform() {},
      drawImage(
        image: unknown,
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        dx: number,
        dy: number,
        dw: number,
        dh: number,
      ) {
        assert.equal(image, source);
        if (y * 1.5 < dy || y * 1.5 >= dy + dh) return;
        assert(Math.abs(sx + (sw * (x * 1.5 - dx)) / dw - oldX * 1.5) < 1);
        assert(Math.abs(sy + (sh * (y * 1.5 - dy)) / dh - oldY * 1.5) < 1);
        sampled = true;
      },
    };
    const target = {
      clientWidth: 1200,
      clientHeight: 720,
      getContext: () => ctx,
    } as unknown as HTMLCanvasElement;
    assert(
      zoomPreview(source, target, from, to, () => {
        edges = true;
      }),
    );
    assert(sampled);
    assert.equal(edges, k < 1);
    assert.equal(target.width, source.width);
    assert.equal(target.height, source.height);
  }
});
