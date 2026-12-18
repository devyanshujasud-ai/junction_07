import test from "node:test";
import assert from "node:assert/strict";
import { parseFrame, frameDecoder, listen, type Reading } from "../lib/esp32";
test("ESP32 uses a strict 15 cm threshold and active-low IR", () => {
  assert.deepEqual(parseFrame("GG1,14,15,0,1")?.slots, [
    "Parked",
    "Vacant",
    "Parked",
  ]);
  assert.deepEqual(parseFrame("GG1,-1,0,1,0")?.slots, [
    "Unknown",
    "Parked",
    "Vacant",
  ]);
  for (const line of [
    "",
    "OLED not found",
    "GG1,511,15,0,0",
    "GG1,7,5,2,0",
    "GG1,1,3,1",
    "GG1,-2,8,1,0",
  ])
    assert.equal(parseFrame(line), null);
});
test("ESP32 handles USB fragmentation, boot noise, CRLF and multiple frames", () => {
  const frames: Reading[] = [];
  const decode = frameDecoder((f) => frames.push(f));
  for (const data of ["boot\r\nGG1,2", "4,6,0,1\r", "\nGG1,15,5,1,0\n"])
    decode(new TextEncoder().encode(data));
  assert.equal(frames.length, 2);
  assert.deepEqual(frames[0].raw, ["24 cm", "6 cm", "LOW"]);
  assert.equal(frames[1].oled, false);
});
test("disconnect cancels a pending read and releases the port", async () => {
  const c = new AbortController();
  let closed = false;
  const readable = new ReadableStream<Uint8Array>();
  await listen(
    {
      readable,
      async open({ baudRate }) {
        assert.equal(baudRate, 115200);
      },
      async close() {
        closed = true;
      },
    },
    c.signal,
    () => queueMicrotask(() => c.abort()),
    () => assert.fail(),
  );
  assert.ok(closed && !readable.locked);
});
