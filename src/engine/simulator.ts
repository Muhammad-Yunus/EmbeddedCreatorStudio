import {
  SchematicComponent,
  SchematicWire,
  SimSignalState,
  TelemetrySample,
} from '../types/psoc';

export interface SimInputs {
  controlRegBits: number; // 3-bit toggle (bit 0, 1, 2)
  adcPotVolts: number; // 0.0 .. 3.3V
  thermistorTempC: number; // -10 .. 100 C
  touchPressed0: boolean;
  touchPressed1: boolean;
}

const dffMemory = new Map<string, { q: number; prevClk: number }>();
const srLatchMemory = new Map<string, number>();
const schmittMemory = new Map<string, number>();
const counterMemory = new Map<string, number>();

export function evaluateSimulationStep(
  t: number,
  components: SchematicComponent[],
  wires: SchematicWire[],
  inputs: SimInputs
): {
  portStates: Record<string, SimSignalState>;
  sample: TelemetrySample;
} {
  const portStates: Record<string, SimSignalState> = {};

  const setPort = (
    compId: string,
    portId: string,
    value: number,
    domain: SimSignalState['domain'],
    label: string
  ) => {
    portStates[`${compId}:${portId}`] = { value, domain, label };
  };

  const getInput = (compId: string, portId: string, fallback = 0): number => {
    const w = wires.find((x) => x.toCompId === compId && x.toPortId === portId);
    if (!w) return fallback;
    const src = portStates[`${w.fromCompId}:${w.fromPortId}`];
    return src ? src.value : fallback;
  };

  const clkPulse = Math.floor(t * 4) % 2;

  // Pass 1: Independent Sources (Clock, Control_Reg, Vref, Input/Analog Pins, CapSense, Thermistor)
  for (const c of components) {
    if (c.type === 'Clock') {
      setPort(c.id, 'clk', clkPulse, 'digital', clkPulse ? 'HIGH' : 'LOW');
    } else if (c.type === 'Control_Reg') {
      const b0 = inputs.controlRegBits & 1 ? 1 : 0;
      const b1 = inputs.controlRegBits & 2 ? 1 : 0;
      const b2 = inputs.controlRegBits & 4 ? 1 : 0;
      setPort(c.id, 'control_0', b0, 'digital', `${b0}`);
      setPort(c.id, 'control_1', b1, 'digital', `${b1}`);
      setPort(c.id, 'control_2', b2, 'digital', `${b2}`);
    } else if (c.type === 'Vref') {
      const v = parseFloat(String(c.params.voltage ?? '1.024')) || 1.024;
      setPort(c.id, 'out', v, 'analog', `${v.toFixed(2)}V`);
    } else if (c.type === 'Vcc') {
      const v = parseFloat(String(c.params.rail ?? '3.3V')) || 3.3;
      setPort(c.id, 'vdd', v, 'offchip', `${v.toFixed(1)}V`);
    } else if (c.type === 'Potentiometer') {
      const pct = Number(c.params.wiperPct ?? 50);
      const vWiper = (pct / 100) * 3.3;
      setPort(c.id, 'wiper', vWiper, 'analog', `${vWiper.toFixed(2)}V`);
    } else if (c.type === 'Pin') {
      const dir = String(c.params.direction ?? 'Output');
      if (dir === 'Analog' || dir === 'Input') {
        setPort(c.id, 'sig_r', inputs.adcPotVolts, 'analog', `${inputs.adcPotVolts.toFixed(2)}V`);
        setPort(c.id, 'sig', inputs.adcPotVolts, 'analog', `${inputs.adcPotVolts.toFixed(2)}V`);
      }
    } else if (c.type === 'CapSense') {
      const d0 = inputs.touchPressed0 ? 1 : 0;
      const d1 = inputs.touchPressed1 ? 1 : 0;
      setPort(c.id, 'touch_det0', d0, 'digital', d0 ? 'TOUCH' : 'IDLE');
      setPort(c.id, 'touch_det1', d1, 'digital', d1 ? 'TOUCH' : 'IDLE');
      setPort(c.id, 'raw_count', d0 || d1 ? 42800 : 32000, 'digital', d0 || d1 ? '42.8k' : '32.0k');
      setPort(c.id, 'interrupt', d0 || d1 ? 1 : 0, 'interrupt', d0 || d1 ? 'IRQ' : '0');
    } else if (c.type === 'Thermistor') {
      const beta = Number(c.params.beta ?? 3950);
      const rRef = Number(c.params.rRef ?? 10000);
      const tempK = inputs.thermistorTempC + 273.15;
      const rNtc = rRef * Math.exp(beta * (1 / tempK - 1 / 298.15));
      const vTherm = 3.3 * (rNtc / (rRef + rNtc));
      setPort(c.id, 'vt', vTherm, 'analog', `${vTherm.toFixed(2)}V`);
    }
  }

  // Pass 2: ADC, PWM, MCPWM, Counter, QuadDec, RMT_TX, I2S, Comms
  let adcVoltage = inputs.adcPotVolts;
  let pwmDuty = 50;
  let filteredVoltage = 0;

  for (const c of components) {
    if (c.type === 'ADC_DelSig' || c.type === 'ADC_SAR') {
      const inPort = c.type === 'ADC_DelSig' ? 'v_in_p' : 'vplus';
      adcVoltage = getInput(c.id, inPort, inputs.adcPotVolts);
      setPort(c.id, 'eoc', clkPulse, 'digital', `${adcVoltage.toFixed(2)}V`);
      setPort(c.id, 'drq', clkPulse, 'digital', clkPulse ? 'DMA' : '0');
    } else if (c.type === 'PWM' || c.type === 'MCPWM') {
      pwmDuty = Number(c.params.dutyPercent ?? 50);
      const modulated = (t * 2) % 1 < pwmDuty / 100 ? 1 : 0;
      if (c.type === 'PWM') {
        setPort(c.id, 'pwm1', modulated, 'digital', `${pwmDuty}%`);
        setPort(c.id, 'pwm2', modulated ? 0 : 1, 'digital', `${100 - pwmDuty}%`);
        setPort(c.id, 'ov', clkPulse, 'digital', `${clkPulse}`);
        setPort(c.id, 'tc', clkPulse, 'digital', `${clkPulse}`);
        setPort(c.id, 'interrupt', clkPulse, 'interrupt', 'IRQ');
      } else {
        setPort(c.id, 'pwmH', modulated, 'digital', `${pwmDuty}%`);
        setPort(c.id, 'pwmL', modulated ? 0 : 1, 'digital', `${100 - pwmDuty}%`);
        setPort(c.id, 'interrupt', clkPulse, 'interrupt', 'IRQ');
      }
    } else if (c.type === 'Counter' || c.type === 'QuadDec') {
      const prev = counterMemory.get(c.id) ?? 0;
      const period = Number(c.params.period ?? 1000);
      const next = (prev + (clkPulse ? 1 : 0)) % Math.max(1, period);
      counterMemory.set(c.id, next);
      setPort(c.id, 'count', next, 'digital', `#${next}`);
      setPort(c.id, 'tc', next === 0 ? 1 : 0, 'digital', next === 0 ? 'TC' : '0');
    } else if (c.type === 'RMT_TX') {
      const startSig = getInput(c.id, 'start', 1);
      setPort(c.id, 'tx_out', startSig && clkPulse ? 1 : 0, 'digital', startSig ? 'TX' : 'IDLE');
      setPort(c.id, 'done', startSig && !clkPulse ? 1 : 0, 'digital', 'DONE');
    } else if (c.type === 'I2S_RX') {
      const sample = Math.sin(t * 4) * 1.4 + 1.65;
      setPort(c.id, 'sdata', sample, 'digital', `${sample.toFixed(2)}V`);
      setPort(c.id, 'ws_out', clkPulse, 'digital', clkPulse ? 'R' : 'L');
      setPort(c.id, 'drq', 1, 'digital', 'DMA');
    } else if (c.type === 'UART') {
      setPort(c.id, 'tx', clkPulse, 'comms', String(c.params.baudRate ?? '115200'));
    } else if (c.type === 'SPI_Master') {
      setPort(c.id, 'mosi', clkPulse, 'comms', `${c.params.clockMhz ?? 20}MHz`);
      setPort(c.id, 'sclk', clkPulse, 'comms', 'CLK');
    } else if (c.type === 'I2C_Master') {
      setPort(c.id, 'sda', clkPulse, 'comms', String(c.params.freqKhz ?? '400kHz'));
      setPort(c.id, 'scl', clkPulse, 'comms', 'SCL');
    } else if (c.type === 'CAN_TWAI') {
      setPort(c.id, 'tx', clkPulse, 'comms', String(c.params.bitrate ?? '500 kbps'));
      setPort(c.id, 'rx_irq', clkPulse, 'interrupt', 'FRAME');
    } else if (c.type === 'Watchdog') {
      const feed = getInput(c.id, 'feed', 1);
      setPort(c.id, 'reset', feed ? 0 : 1, 'interrupt', feed ? 'OK' : 'RST!');
      setPort(c.id, 'timeout', feed ? 0 : 1, 'interrupt', feed ? 'ARMED' : 'WDT!');
    } else if (c.type === 'Pulse_Gen') {
      const trig = getInput(c.id, 'trig', clkPulse) > 0.5 ? 1 : 0;
      setPort(c.id, 'pulse', trig, 'digital', trig ? 'HIGH' : '0');
      setPort(c.id, 'done', trig ? 0 : 1, 'interrupt', trig ? 'RUN' : 'DONE');
    }
  }

  // Pass 3: Filters, DSP, Opamp, PGA, Comparator, Mux, AMux, Gates, DFF, LUT, GDMA, I2S_TX, ULP
  for (let pass = 0; pass < 2; pass++) {
    for (const c of components) {
      if (c.type === 'GDMA') {
        const din = getInput(c.id, 'tr_in', getInput(c.id, 'drq', clkPulse));
        setPort(c.id, 'nrq', din, 'digital', 'BUF');
        setPort(c.id, 'tr_out', clkPulse, 'digital', 'XFER');
      } else if (c.type === 'FIR_Filter') {
        const rawIn = getInput(c.id, 'in', (pwmDuty / 100) * 3.3);
        filteredVoltage = rawIn * 0.92 + 0.08 * Math.sin(t * 2) * 0.15;
        setPort(c.id, 'out', filteredVoltage, 'analog', `${filteredVoltage.toFixed(2)}V`);
        setPort(c.id, 'isr', clkPulse, 'interrupt', 'RDY');
      } else if (c.type === 'FFT_Accel') {
        const din = getInput(c.id, 'din', 1);
        setPort(c.id, 'dout', din, 'digital', `${c.params.points ?? 1024}pt`);
        setPort(c.id, 'eoc', clkPulse, 'digital', 'BIN');
        setPort(c.id, 'done', clkPulse, 'interrupt', 'DONE');
      } else if (c.type === 'PID_Ctrl') {
        const sp = getInput(c.id, 'setpoint', 1.65);
        const fb = getInput(c.id, 'feedback', inputs.adcPotVolts);
        const err = sp - fb;
        const out = Math.max(0, Math.min(3.3, 1.65 + err * Number(c.params.kp ?? 1.2)));
        setPort(c.id, 'error', err, 'digital', `${err.toFixed(2)}V`);
        setPort(c.id, 'out', out, 'digital', `${out.toFixed(2)}V`);
      } else if (c.type === 'I2S_TX') {
        const sd = getInput(c.id, 'sdata', 1.65);
        setPort(c.id, 'tx_out', sd, 'digital', `${sd.toFixed(2)}V`);
      } else if (c.type === 'Opamp') {
        const inp = getInput(c.id, 'in_p', filteredVoltage || inputs.adcPotVolts);
        setPort(c.id, 'out', inp, 'analog', `${inp.toFixed(2)}V`);
      } else if (c.type === 'PGA') {
        const gainStr = String(c.params.gain ?? '8x');
        const gain = parseFloat(gainStr) || 8;
        const vin = getInput(c.id, 'vin', inputs.adcPotVolts);
        const vout = Math.min(3.3, vin * 0.2 * gain);
        setPort(c.id, 'vout', vout, 'analog', `${vout.toFixed(2)}V`);
      } else if (c.type === 'Comparator') {
        const inp = getInput(c.id, 'in_p', inputs.adcPotVolts);
        const thr = getInput(c.id, 'in_n', Number(c.params.thresholdV ?? 0.5));
        const trip = inp > thr ? 1 : 0;
        setPort(c.id, 'out', trip, 'interrupt', trip ? 'TRIP!' : 'OK');
      } else if (c.type === 'DAC') {
        const initV = Number(c.params.initVolts ?? 1.65);
        const din = getInput(c.id, 'din', initV);
        const vout = Math.max(0, Math.min(3.3, din > 1 ? initV : din * 3.3));
        setPort(c.id, 'vout', vout, 'analog', `${vout.toFixed(2)}V`);
      } else if (c.type === 'Sample_Hold') {
        const vin = getInput(c.id, 'vin', inputs.adcPotVolts);
        setPort(c.id, 'vout', vin, 'analog', `${vin.toFixed(2)}V`);
      } else if (c.type === 'Mux') {
        const sel = Number(c.params.defaultSel ?? '0');
        const v = sel === 0 ? getInput(c.id, 'in0', 0) : getInput(c.id, 'in1', 0);
        setPort(c.id, 'out', v, 'digital', `${v > 0.5 ? 'CH' + sel + ':HI' : 'CH' + sel + ':LO'}`);
      } else if (c.type === 'Demux') {
        const sel = getInput(c.id, 'sel', Number(c.params.defaultSel ?? '0')) > 0.5 ? 1 : 0;
        const vin = getInput(c.id, 'in', 0) > 0.5 ? 1 : 0;
        setPort(c.id, 'out0', sel === 0 ? vin : 0, 'digital', `${sel === 0 ? vin : 0}`);
        setPort(c.id, 'out1', sel === 1 ? vin : 0, 'digital', `${sel === 1 ? vin : 0}`);
      } else if (c.type === 'AMux') {
        const sel = Number(c.params.activeCh ?? '0');
        const v = sel === 0 ? getInput(c.id, 'ch0', inputs.adcPotVolts) : getInput(c.id, 'ch1', inputs.adcPotVolts);
        setPort(c.id, 'out', v, 'analog', `${v.toFixed(2)}V`);
      } else if (c.type === 'LUT') {
        const i0 = getInput(c.id, 'in0', 0) > 0.5 ? 1 : 0;
        const i1 = getInput(c.id, 'in1', 0) > 0.5 ? 2 : 0;
        const i2 = getInput(c.id, 'in2', 0) > 0.5 ? 4 : 0;
        const table = parseInt(String(c.params.truthTable ?? '0xCA'), 16) || 0xca;
        const out = (table >> (i0 | i1 | i2)) & 1;
        setPort(c.id, 'out0', out, 'digital', `${out}`);
        setPort(c.id, 'out1', out ^ 1, 'digital', `${out ^ 1}`);
      } else if (c.type === 'DFF') {
        const clk = getInput(c.id, 'clock', clkPulse) > 0.5 ? 1 : 0;
        const d = getInput(c.id, 'd', 0) > 0.5 ? 1 : 0;
        const prev = dffMemory.get(c.id) ?? { q: Number(c.params.initQ ?? 0), prevClk: 0 };
        const q = prev.prevClk === 0 && clk === 1 ? d : prev.q;
        dffMemory.set(c.id, { q, prevClk: clk });
        setPort(c.id, 'q', q, 'digital', `Q=${q}`);
      } else if (c.type === 'SR_Latch') {
        const s = getInput(c.id, 's', 0) > 0.5 ? 1 : 0;
        const r = getInput(c.id, 'r', 0) > 0.5 ? 1 : 0;
        let q = srLatchMemory.get(c.id) ?? Number(c.params.initQ ?? 0);
        if (s && !r) q = 1;
        else if (!s && r) q = 0;
        srLatchMemory.set(c.id, q);
        setPort(c.id, 'q', q, 'digital', `Q=${q}`);
        setPort(c.id, 'qn', q ^ 1, 'digital', `!Q=${q ^ 1}`);
      } else if (c.type === 'AND' || c.type === 'NAND') {
        const a = getInput(c.id, 'a', inputs.controlRegBits & 1) > 0.5 ? 1 : 0;
        const b = getInput(c.id, 'b', clkPulse) > 0.5 ? 1 : 0;
        const y = c.type === 'NAND' ? (a & b) ^ 1 : a & b;
        setPort(c.id, 'y', y, 'digital', `${y}`);
      } else if (c.type === 'OR' || c.type === 'NOR') {
        const a = getInput(c.id, 'a', 0) > 0.5 ? 1 : 0;
        const b = getInput(c.id, 'b', 0) > 0.5 ? 1 : 0;
        const y = c.type === 'NOR' ? (a | b) ^ 1 : a | b;
        setPort(c.id, 'y', y, 'digital', `${y}`);
      } else if (c.type === 'XOR' || c.type === 'XNOR') {
        const a = getInput(c.id, 'a', 0) > 0.5 ? 1 : 0;
        const b = getInput(c.id, 'b', 0) > 0.5 ? 1 : 0;
        const y = c.type === 'XNOR' ? (a ^ b) ^ 1 : a ^ b;
        setPort(c.id, 'y', y, 'digital', `${y}`);
      } else if (c.type === 'NOT') {
        const a = getInput(c.id, 'a', 0) > 0.5 ? 1 : 0;
        setPort(c.id, 'y', a ? 0 : 1, 'digital', `${a ? 0 : 1}`);
      } else if (c.type === 'BUF') {
        const a = getInput(c.id, 'a', 0) > 0.5 ? 1 : 0;
        setPort(c.id, 'y', a, 'digital', `${a}`);
      } else if (c.type === 'Schmitt_Trigger') {
        const vin = getInput(c.id, 'a', inputs.adcPotVolts);
        const vHigh = Number(c.params.vHigh ?? 2.1);
        const vLow = Number(c.params.vLow ?? 0.9);
        let state = schmittMemory.get(c.id) ?? 0;
        if (vin >= vHigh) state = 1;
        else if (vin <= vLow) state = 0;
        schmittMemory.set(c.id, state);
        setPort(c.id, 'y', state, 'digital', state ? 'HIGH' : 'LOW');
      } else if (c.type === 'ULP_Wakeup') {
        const wake =
          getInput(c.id, 'ext_wake', 0) > 0.5 || getInput(c.id, 'touch_wake', 0) > 0.5 ? 1 : 0;
        setPort(c.id, 'wakeup_trigger', wake, 'interrupt', wake ? 'WAKE!' : 'SLEEP');
        setPort(c.id, 'interrupt', wake, 'interrupt', wake ? 'IRQ' : '0');
      } else if (c.type === 'Pin') {
        const dir = String(c.params.direction ?? 'Output');
        if (dir === 'Output' || dir === 'Bidirectional') {
          const incoming = getInput(c.id, 'sig', getInput(c.id, 'sig_r', 0));
          setPort(c.id, 'sig', incoming, 'digital', `${incoming.toFixed(2)}`);
        }
      }
    }
  }

  let statusByte = inputs.controlRegBits & 0x07;
  if (inputs.touchPressed0) statusByte |= 0x01;
  if (inputs.touchPressed1) statusByte |= 0x02;

  if (filteredVoltage === 0) {
    filteredVoltage = (pwmDuty / 100) * 3.3;
  }

  return {
    portStates,
    sample: {
      t,
      adcVoltage,
      pwmDuty,
      filteredVoltage,
      statusByte,
      dacOut: filteredVoltage,
    },
  };
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

export async function connectWebSerial(
  onLine: (line: string) => void,
  baudRate = 115200
): Promise<{ close: () => Promise<void>; write: (text: string) => Promise<void> }> {
  const nav = navigator as unknown as {
    serial?: {
      requestPort: () => Promise<{
        open: (opts: { baudRate: number }) => Promise<void>;
        close: () => Promise<void>;
        readable: ReadableStream<Uint8Array> | null;
        writable: WritableStream<Uint8Array> | null;
      }>;
    };
  };

  if (!nav.serial) {
    throw new Error('Web Serial API is not supported in this browser (use Chrome or Edge).');
  }

  const port = await nav.serial.requestPort();
  await port.open({ baudRate });

  const decoder = new TextDecoderStream();
  let reading = true;

  if (port.readable) {
    const pipePromise = port.readable.pipeTo(decoder.writable as WritableStream<Uint8Array>);
    const reader = decoder.readable.getReader();
    (async () => {
      let buf = '';
      try {
        while (reading) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            buf += value;
            const lines = buf.split('\n');
            buf = lines.pop() ?? '';
            for (const l of lines) {
              onLine(l.replace(/\r$/, ''));
            }
          }
        }
      } catch {
        // stream closed
      } finally {
        reader.releaseLock();
      }
      await pipePromise.catch(() => {});
    })();
  }

  const writer = port.writable ? port.writable.getWriter() : null;
  const encoder = new TextEncoder();

  return {
    write: async (text: string) => {
      if (writer) {
        await writer.write(encoder.encode(text));
      }
    },
    close: async () => {
      reading = false;
      if (writer) {
        writer.releaseLock();
      }
      await port.close();
    },
  };
}
