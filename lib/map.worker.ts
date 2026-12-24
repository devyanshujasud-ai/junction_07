import { paint, streets, type City } from "./city";
import type { Frame } from "./mapRenderer";

let city: City;
const surface = new OffscreenCanvas(1, 1);
// Keep the thousands of clipped building draws off the compositor's GPU
// queue. Only the completed bitmap needs to be uploaded for display.
surface.getContext("2d", { willReadFrequently: true });
self.onmessage = ({ data }: MessageEvent<Frame>) => {
  const { area, view, traffic, transit, paths, width, height, ratio } = data;
  city ??= streets(area);
  paint(
    surface,
    city,
    view,
    area,
    traffic,
    transit,
    true,
    paths,
    width,
    height,
    ratio,
    data.margin,
  );
  const bitmap = surface.transferToImageBitmap();
  self.postMessage(bitmap, { transfer: [bitmap] });
};
