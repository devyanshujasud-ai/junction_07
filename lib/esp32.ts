export type Slot = "Parked" | "Vacant" | "Unknown";
export type Reading = { slots: Slot[]; raw: string[]; oled: boolean };
export function parseFrame(line: string): Reading | null {
  if (!/^GG1,(?:-1|\d{1,3}),(?:-1|\d{1,3}),[01],[01]$/.test(line)) return null;
  const [a, b, ir, oled] = line.split(",").slice(1).map(Number);
  if (a > 510 || b > 510) return null;
  const status = (cm: number): Slot =>
    cm < 0 ? "Unknown" : cm < 15 ? "Parked" : "Vacant";
  const distance = (cm: number) => (cm < 0 ? "No echo" : cm + " cm");
  return {
    slots: [status(a), status(b), ir ? "Vacant" : "Parked"],
    raw: [distance(a), distance(b), ir ? "HIGH" : "LOW"],
    oled: Boolean(oled),
  };
}

// Serial reads can contain boot logs, half a frame, or several frames.
export function frameDecoder(receive: (reading: Reading) => void) {
  const decoder = new TextDecoder();
  let pending = "";
  return (chunk: Uint8Array) => {
    const lines = (pending + decoder.decode(chunk, { stream: true })).split(
      "\n",
    );
    pending = lines.pop()!.slice(-64);
    for (const line of lines) {
      const frame = parseFrame(line.trim());
      if (frame) receive(frame);
    }
  };
}
export interface BoardPort {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}
export function serialAPI() {
  return (
    navigator as Navigator & { serial?: { requestPort(): Promise<BoardPort> } }
  ).serial;
}
export async function listen(
  port: BoardPort,
  signal: AbortSignal,
  onOpen: () => void,
  receive: (reading: Reading) => void,
) {
  if (signal.aborted) return;
  await port.open({ baudRate: 115200 });
  try {
    if (signal.aborted) return;
    if (!port.readable) throw new Error("No serial stream");
    const reader = port.readable.getReader();
    const stop = () => {
      void reader.cancel().catch(() => {});
    };
    signal.addEventListener("abort", stop);
    const decode = frameDecoder(receive);
    try {
      onOpen();
      while (!signal.aborted) {
        const { value, done } = await reader.read();
        if (done || signal.aborted) break;
        decode(value);
      }
    } finally {
      signal.removeEventListener("abort", stop);
      reader.releaseLock();
    }
  } finally {
    await port.close();
  }
}
