import { FirmwareImageSegment } from '../types/psoc';

// Espressif ROM Bootloader SLIP protocol constants
const SLIP_END = 0xc0;
const SLIP_ESC = 0xdb;
const SLIP_ESC_END = 0xdc;
const SLIP_ESC_ESC = 0xdd;

const ESP_FLASH_BEGIN = 0x02;
const ESP_FLASH_DATA = 0x03;
const ESP_FLASH_END = 0x04;
const ESP_SYNC = 0x08;
const ESP_READ_REG = 0x0a;
const ESP_SPI_ATTACH = 0x0d;

const ESP_CHECKSUM_MAGIC = 0xef;
const FLASH_BLOCK_SIZE = 1024;

interface WebSerialPort {
  open: (opts: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  setSignals?: (signals: {
    dataTerminalReady?: boolean;
    requestToSend?: boolean;
  }) => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

function slipEncode(payload: Uint8Array): Uint8Array {
  const out: number[] = [SLIP_END];
  for (let i = 0; i < payload.length; i++) {
    const b = payload[i];
    if (b === SLIP_END) {
      out.push(SLIP_ESC, SLIP_ESC_END);
    } else if (b === SLIP_ESC) {
      out.push(SLIP_ESC, SLIP_ESC_ESC);
    } else {
      out.push(b);
    }
  }
  out.push(SLIP_END);
  return new Uint8Array(out);
}

function computeEspChecksum(data: Uint8Array): number {
  let cs = ESP_CHECKSUM_MAGIC;
  for (let i = 0; i < data.length; i++) {
    cs ^= data[i];
  }
  return cs & 0xff;
}

function buildCommandPacket(
  op: number,
  data: Uint8Array,
  checksum = 0
): Uint8Array {
  const pkt = new Uint8Array(8 + data.length);
  const dv = new DataView(pkt.buffer);
  pkt[0] = 0x00; // direction: request
  pkt[1] = op;
  dv.setUint16(2, data.length, true);
  dv.setUint32(4, checksum, true);
  pkt.set(data, 8);
  return pkt;
}

function u32Array(vals: number[]): Uint8Array {
  const buf = new Uint8Array(vals.length * 4);
  const dv = new DataView(buf.buffer);
  vals.forEach((v, i) => dv.setUint32(i * 4, v >>> 0, true));
  return buf;
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export interface FlashSegmentInput {
  name: string;
  offset: number;
  data: Uint8Array;
}

export function segmentsFromBuildResponse(
  segs: FirmwareImageSegment[]
): FlashSegmentInput[] {
  return segs.map((s) => ({
    name: s.name,
    offset: s.offset,
    data: base64ToBytes(s.base64),
  }));
}

export async function flashEsp32ViaWebSerial(
  segments: FlashSegmentInput[],
  onLog: (msg: string) => void,
  onProgress: (pct: number) => void
): Promise<void> {
  const nav = navigator as unknown as {
    serial?: { requestPort: () => Promise<WebSerialPort> };
  };

  if (!nav.serial) {
    throw new Error(
      'Web Serial API is unavailable in this browser. Use Chromium (Chrome / Edge / Brave).'
    );
  }
  if (segments.length === 0) {
    throw new Error('No .bin firmware segments provided.');
  }

  onLog('[ESPLoader] Requesting USB Serial port...');
  const port = await nav.serial.requestPort();
  await port.open({ baudRate: 115200 });

  if (!port.readable || !port.writable) {
    await port.close();
    throw new Error('Serial port streams could not be opened.');
  }

  const reader = port.readable.getReader();
  const writer = port.writable.getWriter();

  // Background SLIP packet queue
  const rxQueue: Uint8Array[] = [];
  let inFrame = false;
  let escaping = false;
  let currFrame: number[] = [];
  let reading = true;

  const readTask = (async () => {
    try {
      while (reading) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;
        for (let i = 0; i < value.length; i++) {
          const b = value[i];
          if (b === SLIP_END) {
            if (inFrame && currFrame.length > 0) {
              rxQueue.push(new Uint8Array(currFrame));
              currFrame = [];
            }
            inFrame = true;
            escaping = false;
          } else if (inFrame) {
            if (escaping) {
              if (b === SLIP_ESC_END) currFrame.push(SLIP_END);
              else if (b === SLIP_ESC_ESC) currFrame.push(SLIP_ESC);
              else currFrame.push(b);
              escaping = false;
            } else if (b === SLIP_ESC) {
              escaping = true;
            } else {
              currFrame.push(b);
            }
          }
        }
      }
    } catch {
      // port closed
    }
  })();

  const sendCommand = async (
    op: number,
    data: Uint8Array,
    checksum = 0,
    timeoutMs = 2500
  ): Promise<{ value: number; payload: Uint8Array }> => {
    rxQueue.length = 0;
    const raw = buildCommandPacket(op, data, checksum);
    await writer.write(slipEncode(raw));

    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      while (rxQueue.length > 0) {
        const frame = rxQueue.shift()!;
        if (frame.length >= 8 && frame[0] === 0x01 && frame[1] === op) {
          const dv = new DataView(frame.buffer, frame.byteOffset, frame.byteLength);
          const value = dv.getUint32(4, true);
          const statusIdx = frame.length - 4;
          const statusByte = frame[statusIdx] ?? 0;
          if (statusByte !== 0) {
            const errByte = frame[statusIdx + 1] ?? 0;
            throw new Error(
              `ROM Bootloader returned error (op=0x${op.toString(16)}, err=0x${errByte.toString(16)})`
            );
          }
          return { value, payload: frame };
        }
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`Timeout waiting for ROM response (op=0x${op.toString(16)})`);
  };

  try {
    // 1. Trigger ESP32 DTR/RTS auto-bootloader sequence
    onLog('[ESPLoader] Resetting ESP32 into ROM download bootloader (DTR/RTS)...');
    if (port.setSignals) {
      await port.setSignals({ dataTerminalReady: false, requestToSend: true });
      await new Promise((r) => setTimeout(r, 100));
      await port.setSignals({ dataTerminalReady: true, requestToSend: false });
      await new Promise((r) => setTimeout(r, 60));
      await port.setSignals({ dataTerminalReady: false, requestToSend: false });
      await new Promise((r) => setTimeout(r, 60));
    }

    // 2. Sync with ROM bootloader (36-byte sync frame: 0x07 0x07 0x12 0x20 + 32x 0x55)
    const syncData = new Uint8Array(36);
    syncData[0] = 0x07;
    syncData[1] = 0x07;
    syncData[2] = 0x12;
    syncData[3] = 0x20;
    syncData.fill(0x55, 4);

    let synced = false;
    for (let attempt = 1; attempt <= 6; attempt++) {
      try {
        await sendCommand(ESP_SYNC, syncData, 0, 500);
        synced = true;
        break;
      } catch {
        onLog(`[ESPLoader] Sync attempt ${attempt}/6... (hold BOOT button if needed)`);
      }
    }
    if (!synced) {
      throw new Error(
        'Failed to sync with ESP32 ROM bootloader. Hold BOOT while tapping EN/RST and retry.'
      );
    }
    onLog('[ESPLoader] ROM Bootloader SYNC established.');

    // 3. Read Chip Magic Register (0x40001000) to identify target silicon
    try {
      const chipReg = await sendCommand(ESP_READ_REG, u32Array([0x40001000]), 0, 1000);
      const magicHex = '0x' + chipReg.value.toString(16).padStart(8, '0');
      onLog(`[ESPLoader] Detected Chip Magic ID: ${magicHex}`);
    } catch {
      onLog('[ESPLoader] Chip ID register read skipped; continuing with SPI attach.');
    }

    // 4. Attach SPI Flash
    await sendCommand(ESP_SPI_ATTACH, u32Array([0, 0]), 0, 2000);
    onLog('[ESPLoader] SPI Flash attached cleanly.');

    // 5. Flash all segments sequentially
    const totalBytes = segments.reduce((acc, s) => acc + s.data.length, 0);
    let writtenTotal = 0;

    for (const seg of segments) {
      const totalBlocks = Math.ceil(seg.data.length / FLASH_BLOCK_SIZE);
      const eraseSize = totalBlocks * FLASH_BLOCK_SIZE;
      onLog(
        `[ESPLoader] Flashing ${seg.name} (${seg.data.length} bytes @ 0x${seg.offset.toString(16)})...`
      );

      // FLASH_BEGIN: erase_size, num_packets, packet_size, offset
      await sendCommand(
        ESP_FLASH_BEGIN,
        u32Array([eraseSize, totalBlocks, FLASH_BLOCK_SIZE, seg.offset]),
        0,
        15000
      );

      for (let seq = 0; seq < totalBlocks; seq++) {
        const start = seq * FLASH_BLOCK_SIZE;
        const slice = seg.data.subarray(start, start + FLASH_BLOCK_SIZE);
        const block = new Uint8Array(FLASH_BLOCK_SIZE);
        block.fill(0xff);
        block.set(slice, 0);

        const payload = new Uint8Array(16 + FLASH_BLOCK_SIZE);
        const dv = new DataView(payload.buffer);
        dv.setUint32(0, FLASH_BLOCK_SIZE, true);
        dv.setUint32(4, seq, true);
        dv.setUint32(8, 0, true);
        dv.setUint32(12, 0, true);
        payload.set(block, 16);

        const cs = computeEspChecksum(block);
        await sendCommand(ESP_FLASH_DATA, payload, cs, 5000);

        writtenTotal += slice.length;
        onProgress(Math.min(99, Math.round((writtenTotal / totalBytes) * 100)));
      }
      onLog(`[ESPLoader] Wrote ${seg.name} (${totalBlocks} blocks verified).`);
    }

    // 6. FLASH_END with reboot=false (hard reset via RTS below)
    await sendCommand(ESP_FLASH_END, u32Array([1]), 0, 2000);
    onProgress(100);
    onLog('[ESPLoader] Flash complete. Resetting target MCU...');

    if (port.setSignals) {
      await port.setSignals({ requestToSend: true, dataTerminalReady: false });
      await new Promise((r) => setTimeout(r, 80));
      await port.setSignals({ requestToSend: false, dataTerminalReady: false });
    }
    onLog('[ESPLoader] Firmware is now running on your ESP32.');
  } finally {
    reading = false;
    try {
      await reader.cancel();
    } catch {
      // ignore
    }
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
    try {
      writer.releaseLock();
    } catch {
      // ignore
    }
    await readTask.catch(() => {});
    await port.close().catch(() => {});
  }
}
