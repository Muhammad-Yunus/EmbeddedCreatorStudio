import React, { useState } from 'react';
import {
  Usb,
  X,
  Upload,
  Terminal,
  Download,
  CheckCircle2,
  AlertTriangle,
  Cpu,
} from 'lucide-react';
import { MCU_TARGETS } from '../data/mcuTargets';
import {
  flashEsp32ViaWebSerial,
  FlashSegmentInput,
  segmentsFromBuildResponse,
} from '../engine/espFlasher';
import { isWebSerialSupported } from '../engine/simulator';
import { BuildBackendId, FirmwareImageSegment, McuId } from '../types/psoc';

interface WebSerialModalProps {
  open: boolean;
  onClose: () => void;
  projectName: string;
  targetMcu: McuId;
  selectedBackend: BuildBackendId;
  compiledImages: FirmwareImageSegment[] | null;
  serialConnected: boolean;
  serialLogs: string[];
  onToggleMonitor: () => void;
  onSendSerial: (cmd: string) => void;
  onExportZip: () => void;
}

export const WebSerialModal: React.FC<WebSerialModalProps> = ({
  open,
  onClose,
  projectName,
  targetMcu,
  selectedBackend,
  compiledImages,
  serialConnected,
  serialLogs,
  onToggleMonitor,
  onSendSerial,
  onExportZip,
}) => {
  const [tab, setTab] = useState<'flash' | 'monitor'>('flash');
  const [localFile, setLocalFile] = useState<{
    name: string;
    data: Uint8Array;
    offset: number;
  } | null>(null);
  const [customOffset, setCustomOffset] = useState<'0x10000' | '0x0'>('0x10000');
  const [flashing, setFlashing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [flashLogs, setFlashLogs] = useState<string[]>([]);
  const [flashError, setFlashError] = useState<string | null>(null);
  const [flashDone, setFlashDone] = useState(false);
  const [serialInput, setSerialInput] = useState('');

  if (!open) return null;

  const target = MCU_TARGETS[targetMcu];
  const webSerialOk = isWebSerialSupported();

  const serverSegments: FlashSegmentInput[] = compiledImages?.length
    ? segmentsFromBuildResponse(compiledImages)
    : [];

  const activeSegments: FlashSegmentInput[] =
    serverSegments.length > 0
      ? serverSegments
      : localFile
      ? [
          {
            name: localFile.name,
            offset: parseInt(customOffset, 16),
            data: localFile.data,
          },
        ]
      : [];

  const handleSelectBinFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    setLocalFile({
      name: file.name,
      data: buf,
      offset: parseInt(customOffset, 16),
    });
    setFlashError(null);
    setFlashDone(false);
  };

  const handleStartFlash = async () => {
    if (activeSegments.length === 0) return;
    setFlashing(true);
    setFlashError(null);
    setFlashDone(false);
    setProgress(0);
    setFlashLogs([
      `[Flasher] Target: ${target.label} | Segments: ${activeSegments.length}`,
    ]);
    try {
      await flashEsp32ViaWebSerial(
        activeSegments,
        (line) => setFlashLogs((prev) => [...prev, line]),
        (pct) => setProgress(pct)
      );
      setFlashDone(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Flashing failed';
      setFlashError(msg);
      setFlashLogs((prev) => [...prev, `[ERROR] ${msg}`]);
    } finally {
      setFlashing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <Usb className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-slate-900">
                Web Serial Flash & Hardware Monitor
              </h3>
              <p className="text-[11.5px] text-slate-500 font-mono">
                {projectName} · {target.label}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-2.5 border-b border-slate-200 flex items-center gap-4 bg-slate-50/50">
          <button
            onClick={() => setTab('flash')}
            className={`pb-2.5 text-[12.5px] font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'flash'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Flash Firmware (.bin)
          </button>
          <button
            onClick={() => setTab('monitor')}
            className={`pb-2.5 text-[12.5px] font-semibold border-b-2 flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'monitor'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Live UART Monitor (115200 baud)
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {!webSerialOk && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[12px] text-amber-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This browser does not expose <code className="font-mono">navigator.serial</code>.
                Open Embedded Creator Studio in Chrome, Edge, or Brave over HTTPS/localhost to flash or monitor a physical ESP32 over USB.
              </span>
            </div>
          )}

          {tab === 'flash' ? (
            <>
              {serverSegments.length > 0 ? (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Compiled ESP32 Firmware Images Ready ({serverSegments.length} segments)
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {serverSegments.map((s) => (
                      <div
                        key={s.name}
                        className="px-2.5 py-1.5 rounded bg-white border border-emerald-200/80 font-mono text-[11px]"
                      >
                        <div className="font-semibold text-slate-900">{s.name}</div>
                        <div className="text-slate-500">
                          0x{s.offset.toString(16)} · {(s.data.length / 1024).toFixed(1)} KB
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                  <div className="text-[12px] text-slate-700 leading-relaxed">
                    <strong className="text-slate-900">Active backend: {selectedBackend}.</strong>{' '}
                    Server-side <code className="font-mono">g++</code> verifies C++ SDK types & linkage; to produce a target Xtensa/RISC-V <code className="font-mono">.bin</code>, either switch to a server with PlatformIO/ESP-IDF CLI installed or export the generated project and run <code className="font-mono">pio run</code>, then load the <code className="font-mono">.bin</code> below to flash via Web Serial.
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {localFile ? localFile.name : 'Load .bin Firmware File'}
                      <input
                        type="file"
                        accept=".bin"
                        onChange={handleSelectBinFile}
                        className="hidden"
                      />
                    </label>

                    <select
                      value={customOffset}
                      onChange={(e) => setCustomOffset(e.target.value as '0x10000' | '0x0')}
                      className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white font-mono text-[11.5px] text-slate-800 outline-none"
                    >
                      <option value="0x10000">App Binary @ 0x10000</option>
                      <option value="0x0">Merged Image @ 0x0</option>
                    </select>

                    <button
                      onClick={onExportZip}
                      className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[12px] font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export .zip (pio run)
                    </button>
                  </div>
                </div>
              )}

              {/* Flash Action & Progress */}
              <div className="space-y-2.5">
                <button
                  onClick={handleStartFlash}
                  disabled={!webSerialOk || flashing || activeSegments.length === 0}
                  className="w-full h-10 rounded-lg bg-[#1E293B] hover:bg-slate-800 disabled:opacity-50 text-white text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Usb className="w-4 h-4" />
                  {flashing
                    ? `Flashing ESP32 via ROM Bootloader (${progress}%)...`
                    : 'Connect USB & Flash ESP32 via Web Serial'}
                </button>

                {(flashing || progress > 0) && (
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        flashError ? 'bg-red-500' : 'bg-blue-600'
                      }`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}

                {flashDone && (
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[12px] text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Firmware flashed and ESP32 reset cleanly. Switch to the Live UART Monitor tab to inspect serial output.
                  </div>
                )}

                {flashLogs.length > 0 && (
                  <div className="bg-slate-950 text-slate-200 rounded-lg p-3 font-mono text-[11px] leading-5 max-h-44 overflow-y-auto">
                    {flashLogs.map((l, i) => (
                      <div
                        key={i}
                        className={l.includes('[ERROR]') ? 'text-red-400' : 'text-emerald-300'}
                      >
                        {l}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-slate-600">
                  USB CDC / UART0 Console (`Serial.begin(115200)`)
                </span>
                <button
                  onClick={onToggleMonitor}
                  disabled={!webSerialOk}
                  className={`h-8 px-3 rounded-lg text-[12px] font-semibold cursor-pointer ${
                    serialConnected
                      ? 'bg-red-50 border border-red-200 text-red-700 hover:bg-red-100'
                      : 'bg-slate-900 text-white hover:bg-slate-800'
                  }`}
                >
                  {serialConnected ? 'Disconnect Serial Port' : 'Connect UART Serial Port'}
                </button>
              </div>

              <div className="bg-slate-950 text-slate-100 rounded-lg p-3 font-mono text-[11px] leading-5 h-48 overflow-y-auto">
                {serialLogs.length === 0 ? (
                  <div className="text-slate-500">
                    Connect a USB-UART ESP32 device to stream live Serial.println() logs...
                  </div>
                ) : (
                  serialLogs.map((l, i) => <div key={i}>{l}</div>)
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!serialInput.trim() || !serialConnected) return;
                  onSendSerial(serialInput);
                  setSerialInput('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={serialInput}
                  onChange={(e) => setSerialInput(e.target.value)}
                  disabled={!serialConnected}
                  placeholder="Send UART command to ESP32..."
                  className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 font-mono text-[12px] outline-none focus:border-blue-500 disabled:bg-slate-50"
                />
                <button
                  type="submit"
                  disabled={!serialConnected}
                  className="h-8 px-3 rounded-lg bg-slate-900 text-white text-[12px] font-medium disabled:opacity-40 cursor-pointer"
                >
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
