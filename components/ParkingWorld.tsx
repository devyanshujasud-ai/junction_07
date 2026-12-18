"use client";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Slot } from "@/lib/esp32";

function world(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-9, 9, 6.75, -6.75, 0.1, 100);
  camera.position.set(0, 16, 20);
  camera.lookAt(0, 2.4, 0);
  const sun = new T.DirectionalLight(0xffefce, 2.4);
  sun.position.set(-8, 16, 6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.022;
  scene.add(new T.HemisphereLight(0xfffdff, 0xdce8ff, 1.85), sun);
  const materials = new Map<string, T.MeshStandardMaterial>();
  const shapes = new Map<string, T.BufferGeometry>();
  function shape(
    parent: T.Object3D,
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    const key = [w, h, d, r].join();
    if (!shapes.has(key))
      shapes.set(
        key,
        r === -1
          ? new T.IcosahedronGeometry(1, 1)
          : r === -2
            ? new T.CylinderGeometry(0.5, 0.5, 1, 24)
            : r
              ? new RoundedBoxGeometry(w, h, d, 2, r)
              : new T.BoxGeometry(w, h, d),
      );
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({
          color,
          flatShading: r === -1,
          roughness: 0.75,
        }),
      );
    const part = new T.Mesh(shapes.get(key), materials.get(color));
    if (r < 0) part.scale.set(w, h, d);
    part.position.set(x, y, z);
    part.castShadow = h > 0.07;
    part.receiveShadow = true;
    parent.add(part);
    return part;
  }
  const white = "#fffcf1",
    ink = "#243349",
    yellow = "#ffb713",
    glass = "#234963";
  const block = shape.bind(null, scene);
  block("#90c984", 0, -0.32, 0, 42, 0.5, 42);
  block("#53637a", 0, -0.08, 3, 12.4, 0.16, 13);
  block("#435168", 0, -0.07, 5.8, 32, 0.16, 4.4);
  for (let x = -9; x <= 9; x += 2) block(white, x, 0.02, 5.7, 1, 0.02, 0.075);
  for (let j = 0; j < 4; j++) {
    block(white, (j - 1.5) * 3.7, 0.01, 0, 0.085, 0.02, 6.1);
  }
  block(white, 0, 0.01, -3, 11.1, 0.02, 0.09);
  block("#ddd9ce", 0, 0.08, -4.15, 21, 0.28, 1.8);
  for (let i = -10; i <= 10; i++)
    block(i % 2 ? ink : yellow, i, 0.16, -3.25, 0.98, 0.31, 0.23, 0.04);
  for (const side of [-1, 1]) {
    block(ink, side * 5, 0.02 + 2.9, -3.72, 0.22, 5.8, 0.26);
    block("#c9d3d5", side * 5, 0.45, -3.72, 0.55, 0.7, 0.52, 0.06);
    block("#e5e2d6", side * 7.32, 0.07, 0, 2.36, 0.3, 6.8, 0.14);
    block("#85c56a", side * 7.32, 0.22, 0, 2, 0.19, 6.4, 0.09);
    for (let i = 0; i < 4; i++) {
      const x = side * (7.28 + (i % 2) * 0.24),
        z = -5 + i * 2.6;
      block("#86543e", x, 1, z, 0.34, 2, 0.34, -2);
      block(i % 2 ? "#369967" : "#58b85b", x, 2.25, z, 1, 1.32, 1, -1);
      block("#89cc54", x - 0.38, 2.6, z, 0.7, 0.85, 0.7, -1);
      block("#45a663", x + 0.55, 2.12, z + 0.15, 0.72, 0.92, 0.7, -1);
      for (let k = 0; k < 3; k++)
        block(
          "#70b64f",
          x + 0.47 - k * 0.45,
          0.47,
          z + 0.52,
          0.44,
          0.43,
          0.5,
          -1,
        );
    }
    for (let i = 0; i < 4; i++) {
      const x = side * (2 + i * 3.4),
        h = [5, 6, 4, 7][i];
      block(
        ["#edb780", "#97bcdc", "#f3d09b", "#85b9c0"][i],
        x,
        h / 2,
        -9,
        3.2,
        h,
        3,
        0.1,
      );
      block(white, x, h, -9, 3.35, 0.27, 3.15, 0.05);
      for (let j = 1; j < h; j++)
        for (let k = -1; k <= 1; k++)
          block("#58819c", x + k, j, -7.47, 0.6, 0.62, 0.09);
    }
  }
  const cars = [0, 1, 2].map((i) => {
    const x = (i - 1) * 3.7;
    const pad = block("#98a6b8", x, 0.028, 3.2, 3.16, 0.04, 0.2, 0.02);
    block(ink, x, 0.15, -2.42, 2.1, 0.3, 0.37, 0.06);
    for (const dx of [-0.68, 0, 0.68])
      block(yellow, x + dx, 0.17, -2.42, 0.34, 0.31, 0.38, 0.04);
    const car = new T.Group();
    scene.add(car);
    car.position.set(x, 0, 12);
    const part = shape.bind(null, car),
      paint = ["#f75836", "#109ec3", "#ffbb19"][i];
    part(ink, 0, 0.42, 0, 2.23, 0.38, 3.81, 0.14);
    part(paint, 0, 0.83, 0, 2.35, 0.94, 3.98, 0.32);
    part(glass, 0, 1.38, -0.27, 2.03, 1.1, 2.44, 0.31);
    part(paint, 0, 1.91, -0.28, 1.99, 0.24, 2.07, 0.12);
    part("#a5e4ff", 0, 1.65, 0.921, 1.52, 0.055, 0.035);
    part(ink, 0, 0.65, 1.998, 1.02, 0.22, 0.06, 0.03);
    part(white, 0, 0.48, 2, 0.55, 0.14, 0.05);
    part("#fff5de", 0, 1.296, 1.26, 0.2, 0.02, 0.59);
    for (const s of [-1, 1]) {
      part(white, s * 0.78, 0.94, 1.968, 0.48, 0.29, 0.13, 0.06);
      part(paint, s * 1.15, 1.35, 0.54, 0.35, 0.21, 0.29, 0.09);
      part(paint, s * 1.01, 1.47, -0.34, 0.06, 0.72, 0.12);
      for (const z of [-1.19, 1.19]) {
        part("#192338", s * 1.06, 0.41, z, 0.83, 0.31, 0.83, -2).rotation.z =
          Math.PI / 2;
        part("#b3c6d6", s * 1.22, 0.41, z, 0.47, 0.04, 0.47, -2).rotation.z =
          Math.PI / 2;
      }
    }
    return { car, pad, amount: 0, target: 0 };
  });
  let frame = 0,
    previous = 0;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function draw(now: number) {
    frame = 0;
    const dt = Math.max(0, Math.min(0.4, (now - previous) / 1000));
    previous = now;
    let moving = false;
    for (const c of cars) {
      const delta = c.target - c.amount;
      c.amount += motion.matches
        ? delta
        : Math.sign(delta) * Math.min(Math.abs(delta), dt * 1.05);
      c.car.visible = c.amount > 0;
      const t = c.amount * c.amount * (3 - 2 * c.amount);
      c.car.position.z = 11 * (1 - t) - 0.15;
      c.car.rotation.x = Math.sin(Math.PI * t * 2) * 0.028;
      if (c.amount !== c.target) moving = true;
    }
    renderer.render(scene, camera);
    if (moving) frame = requestAnimationFrame(draw);
  }
  const redraw = () => {
    if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(draw);
    }
  };
  const resize = new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    redraw();
  });
  resize.observe(canvas);
  let lastState = "";
  return {
    update(slots: Slot[]) {
      if (lastState === slots.join()) return;
      lastState = slots.join();
      cars.forEach((c, i) => {
        c.target = Number(slots[i] === "Parked");
        if (slots[i] === "Unknown") c.amount = 0;
        const color =
          slots[i] === "Unknown" ? "#98a6b8" : c.target ? "#f75836" : "#16e89d";
        if (!materials.has(color))
          materials.set(
            color,
            new T.MeshStandardMaterial({
              color,
              emissive: color,
              emissiveIntensity: 0.4,
            }),
          );
        c.pad.material = materials.get(color)!;
      });
      redraw();
    },
    dispose() {
      resize.disconnect();
      cancelAnimationFrame(frame);
      shapes.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}
export default function ParkingWorld({ slots }: { slots: Slot[] }) {
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<ReturnType<typeof world> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try {
      view.current = world(canvas.current!);
    } catch {
      queueMicrotask(() => setFailed(true));
    }
    return () => {
      view.current?.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => {
    view.current?.update(slots);
  }, [slots]);
  return failed ? (
    <div className="lotFallback">
      {slots.map((s, i) => (
        <span key={i}>
          {s === "Parked" ? "🚙" : s === "Vacant" ? "P" : "?"}
        </span>
      ))}
    </div>
  ) : (
    <canvas aria-hidden ref={canvas} />
  );
}
