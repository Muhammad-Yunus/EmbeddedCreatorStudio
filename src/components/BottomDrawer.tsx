import React, { useState } from 'react';
import {
  Play,
  Terminal,
  AlertCircle,
  Radio,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  AlertTriangle,
  Info,
  Pause,
  Send,
  Hammer,
} from 'lucide-react';
import { ResourceSummary } from '../engine/drc';
import { SimInputs } from '../engine/simulator';
import {
  BottomTab,
  BuildBackendId,
  DrcProblem,
  McuId,
  TelemetrySample,
} from '../types/psoc';

interface BottomDrawerProps {
  mcuId: McuId;
  selectedBackend: BuildBackendId;
  activeTab: BottomTab;
  onChangeTab: (tab: BottomTab) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  terminalLogs: string[];
  outputLogs: string[];
  problems: DrcProblem[];
  resources: ResourceSummary;
  measuredMetrics: {
    flashUsedBytes: number;
    sramUsedBytes: number;
    textBytes: number;
    dataBytes: number;
    bssBytes: number;
  } | null;
  buildStatus: 'idle' | 'building' | 'success' | 'failed';
  buildDurationMs: number | null;
  onFocusProblem: (compId?: string) => void;
  simRunning: boolean;
  onToggleSim: () => void;
  simInputs: SimInputs;
  onChangeSimInputs: (patch: Partial<SimInputs>) => void;
  telemetryHistory: TelemetrySample[];
  serialConnected: boolean;
  serialLogs: string[];
  onSendSerial: (cmd: string) => void;
}

export const BottomDrawer: React.FC<BottomDrawerProps> = ({
  selectedBackend,
  activeTab,
  onChangeTab,
  collapsed,
  onToggleCollapse,
  terminalLogs,
  outputLogs,
  problems,
  resources,
  measuredMetrics,
  buildStatus,
  buildDurationMs,
  onFocusProblem,
  simRunning,
  onToggleSim,
  simInputs,
  onChangeSimInputs,
  telemetryHistory,
  serialConnected,
  serialLogs,
  onSendSerial,
}) => {
  const [serialCmd, setSerialCmd] = useState('');
  const errorCount = problems.filter((p) => p.severity === 'error').length;
  const warnCount = problems.filter((p) => p.severity === 'warning').length;

  const displayFlash = measuredMetrics
    ? measuredMetrics.flashUsedBytes
    : resources.flashUsedBytes;
  const displaySram = measuredMetrics
    ? measuredMetrics.sramUsedBytes
    : resources.sramUsedBytes;
  const flashPct = ((displayFlash / resources.flashTotalBytes) * 100).toFixed(1);
  const sramPct = ((displaySram / resources.sramTotalBytes) * 100).toFixed(1);

  const latest = telemetryHistory[telemetryHistory.length - 1] ?? {
    t: 0,
    adcVoltage: simInputs.adcPotVolts,
    pwmDuty: 50,
    filteredVoltage: 1.65,
    statusByte: simInputs.controlRegBits,
    dacOut: 1.65,
  };

  const buildTracePath = (
    extractor: (s: TelemetrySample) => number,
    maxVal: number,
    height = 68,
    width = 340
  ) => {
    if (telemetryHistory.length < 2) return `M 0 ${height / 2} L ${width} ${height / 2}`;
    return telemetryHistory
      .map((s, idx) => {
        const x = (idx / Math.max(1, telemetryHistory.length - 1)) * width;
        const norm = Math.max(0, Math.min(1, extractor(s) / maxVal));
        const y = height - 6 - norm * (height - 12);
        return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <section
      className={`bg-white border-t border-[#E2E8F0] flex flex-col shrink-0 z-20 transition-all duration-150 ${
        collapsed ? 'h-[38px]' : activeTab === 'telemetry' ? 'h-[196px]' : 'h-[164px]'
      }`}
    >
      {/* Tab Header Strip */}
      <div className="h-[36px] px-4 border-b border-slate-100 flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onChangeTab('output');
              if (collapsed) onToggleCollapse();
            }}
            className={`px-2.5 py-1.5 text-[12px] font-medium flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              !collapsed && activeTab === 'output'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Play className="w-3 h-3" />
            Output
          </button>

          <button
            onClick={() => {
              onChangeTab('terminal');
              if (collapsed) onToggleCollapse();
            }}
            className={`px-2.5 py-1.5 text-[12px] font-medium flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              !collapsed && activeTab === 'terminal'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Terminal className="w-3 h-3" />
            Terminal
          </button>

          <button
            onClick={() => {
              onChangeTab('problems');
              if (collapsed) onToggleCollapse();
            }}
            className={`px-2.5 py-1.5 text-[12px] font-medium flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              !collapsed && activeTab === 'problems'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <AlertCircle className="w-3 h-3" />
            Problems
            {(errorCount > 0 || warnCount > 0) && (
              <span
                className={`ml-0.5 text-[10.5px] font-mono font-semibold tabular-nums ${
                  errorCount > 0 ? 'text-red-600' : 'text-amber-600'
                }`}
              >
                ({errorCount + warnCount})
              </span>
            )}
          </button>

          <button
            onClick={() => {
              onChangeTab('telemetry');
              if (collapsed) onToggleCollapse();
            }}
            className={`px-2.5 py-1.5 text-[12px] font-medium flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              !collapsed && activeTab === 'telemetry'
                ? 'border-slate-900 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Radio className="w-3 h-3" />
            Live Telemetry
          </button>
        </div>

        <button
          onClick={onToggleCollapse}
          title={collapsed ? 'Expand Drawer' : 'Collapse Drawer'}
          className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
        >
          {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Body Area */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto px-4 py-2 bg-white min-h-0">
          {activeTab === 'terminal' && (
            <div className="font-mono text-[11.5px] leading-relaxed space-y-0.5">
              {terminalLogs.map((line, i) => (
                <div
                  key={i}
                  className={
                    line.includes('Build Succeeded') || line.includes('SUCCESS')
                      ? 'text-emerald-700 font-semibold'
                      : line.includes('ERROR') || line.includes('FAIL') || line.includes('error:')
                      ? 'text-red-600 font-semibold'
                      : line.includes('warning:')
                      ? 'text-amber-700'
                      : 'text-slate-600'
                  }
                >
                  {line}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'output' && (
            <div className="font-mono text-[11.5px] leading-relaxed space-y-0.5 text-slate-600">
              {outputLogs.map((line, i) => (
                <div key={i}>{line}</div>
              ))}
            </div>
          )}

          {activeTab === 'problems' && (
            <div className="space-y-1">
              {problems.length === 0 ? (
                <div className="py-3 flex items-center gap-2 text-[12px] text-emerald-700 font-medium">
                  <CheckCircle2 className="w-4 h-4" />
                  Zero Electrical DRC or Compiler errors detected.
                </div>
              ) : (
                problems.map((prob) => (
                  <button
                    key={prob.id}
                    onClick={() => onFocusProblem(prob.componentId)}
                    className="w-full px-2.5 py-1.5 rounded-md hover:bg-slate-50 text-left flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    {prob.severity === 'error' ? (
                      <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    ) : prob.severity === 'warning' ? (
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-slate-800">
                        {prob.message}
                      </div>
                      <div className="text-[11px] text-slate-500">{prob.suggestion}</div>
                    </div>
                    {prob.instanceName && (
                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                        {prob.instanceName}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {activeTab === 'telemetry' && (
            <div className="h-full flex items-center gap-5">
              {/* Interactive Simulator Stimuli */}
              <div className="w-72 shrink-0 space-y-2 border-r border-slate-100 pr-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-semibold text-slate-800">
                    Signal Simulator
                  </span>
                  <button
                    onClick={onToggleSim}
                    className={`h-6 px-2.5 rounded text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
                      simRunning
                        ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {simRunning ? (
                      <>
                        <Pause className="w-3 h-3" /> Pause
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" /> Run Sim
                      </>
                    )}
                  </button>
                </div>

                {/* ADC Slider */}
                <div className="space-y-0.5">
                  <div className="flex justify-between text-[11px] font-mono text-slate-600 tabular-nums">
                    <span>ADC_In (V+)</span>
                    <span className="font-semibold text-amber-700">
                      {simInputs.adcPotVolts.toFixed(2)} V
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3.3}
                    step={0.05}
                    value={simInputs.adcPotVolts}
                    onChange={(e) =>
                      onChangeSimInputs({ adcPotVolts: Number(e.target.value) })
                    }
                    className="w-full h-1.5 accent-blue-600 cursor-pointer"
                  />
                </div>

                {/* Control_Reg Bits + Touch Buttons */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10.5px] font-mono text-slate-500 mr-1">
                      CtrlReg:
                    </span>
                    {[0, 1, 2].map((bit) => {
                      const on = Boolean(simInputs.controlRegBits & (1 << bit));
                      return (
                        <button
                          key={bit}
                          onClick={() =>
                            onChangeSimInputs({
                              controlRegBits: simInputs.controlRegBits ^ (1 << bit),
                            })
                          }
                          className={`w-6 h-5 rounded font-mono text-[10.5px] font-semibold border cursor-pointer ${
                            on
                              ? 'bg-emerald-600 text-white border-emerald-700'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          b{bit}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() =>
                      onChangeSimInputs({ touchPressed0: !simInputs.touchPressed0 })
                    }
                    className={`px-2 h-5 rounded font-mono text-[10px] border cursor-pointer ${
                      simInputs.touchPressed0
                        ? 'bg-blue-600 text-white border-blue-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    Touch0
                  </button>
                </div>
              </div>

              {/* Oscilloscope Waveforms */}
              <div className="flex-1 flex items-center gap-4 min-w-0">
                <div className="bg-slate-950 rounded-lg border border-slate-800 p-2 flex-1 h-[98px] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[10px] font-mono px-1">
                    <span className="text-amber-400">CH1 ADC: {latest.adcVoltage.toFixed(2)}V</span>
                    <span className="text-emerald-400">CH2 PWM: {latest.pwmDuty}%</span>
                    <span className="text-sky-400">CH3 Filter: {latest.filteredVoltage.toFixed(2)}V</span>
                    <span className="text-slate-400">STAT: 0x{latest.statusByte.toString(16).toUpperCase().padStart(2, '0')}</span>
                  </div>
                  <svg viewBox="0 0 340 68" className="w-full h-[68px]" preserveAspectRatio="none">
                    <line x1={0} y1={34} x2={340} y2={34} stroke="#1E293B" strokeDasharray="3 3" />
                    <path
                      d={buildTracePath((s) => s.adcVoltage, 3.3)}
                      fill="none"
                      stroke="#FBBF24"
                      strokeWidth={1.6}
                    />
                    <path
                      d={buildTracePath((s) => s.filteredVoltage, 3.3)}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth={1.6}
                    />
                  </svg>
                </div>

                {/* Web Serial Monitor Mini Panel */}
                <div className="w-64 h-[98px] border border-slate-200 rounded-lg flex flex-col overflow-hidden shrink-0">
                  <div className="px-2.5 py-1 bg-slate-50 border-b border-slate-100 text-[10.5px] font-semibold text-slate-700 flex items-center justify-between">
                    <span>Web Serial (115200)</span>
                    <span className={`font-mono text-[10px] ${serialConnected ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {serialConnected ? 'Connected' : 'Standby'}
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto px-2 py-1 font-mono text-[10px] text-slate-600 space-y-0.5">
                    {serialLogs.length === 0 ? (
                      <div className="text-slate-400">Click &quot;Web Serial Flash&quot; to link ESP32 USB port.</div>
                    ) : (
                      serialLogs.slice(-8).map((l, i) => <div key={i}>{l}</div>)
                    )}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (serialCmd.trim()) {
                        onSendSerial(serialCmd);
                        setSerialCmd('');
                      }
                    }}
                    className="border-t border-slate-100 flex items-center px-1.5 h-6"
                  >
                    <input
                      value={serialCmd}
                      onChange={(e) => setSerialCmd(e.target.value)}
                      placeholder="Send serial..."
                      className="flex-1 text-[10.5px] font-mono outline-none bg-transparent"
                    />
                    <button type="submit" className="text-slate-500 hover:text-slate-900 p-0.5 cursor-pointer">
                      <Send className="w-3 h-3" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Status Footer Strip */}
      <div className="h-[32px] px-4 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between text-[11.5px] text-slate-600 shrink-0 select-none">
        <div className="flex items-center gap-4 tabular-nums">
          <span>
            {measuredMetrics ? 'Measured' : 'Est.'} Flash:{' '}
            <strong className="font-mono text-slate-800">
              {displayFlash.toLocaleString()} B ({flashPct}%)
            </strong>
            , SRAM:{' '}
            <strong className="font-mono text-slate-800">
              {displaySram.toLocaleString()} B ({sramPct}%)
            </strong>
            {measuredMetrics && (
              <span className="text-slate-400 font-mono ml-1.5">
                [.text={measuredMetrics.textBytes}B .data={measuredMetrics.dataBytes}B .bss={measuredMetrics.bssBytes}B]
              </span>
            )}
          </span>
          <span className="text-slate-300">|</span>
          {buildStatus === 'building' ? (
            <span className="inline-flex items-center gap-1.5 text-blue-700 font-medium">
              <Hammer className="w-3.5 h-3.5 animate-spin" />
              Compiling via {selectedBackend}...
            </span>
          ) : buildStatus === 'failed' || errorCount > 0 ? (
            <span className="inline-flex items-center gap-1.5 text-red-600 font-medium">
              <AlertCircle className="w-3.5 h-3.5" />
              {buildStatus === 'failed' ? 'Build Failed' : `${errorCount} DRC Error(s)`} — Inspect Problems / Terminal
            </span>
          ) : buildStatus === 'success' ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Build Succeeded{buildDurationMs !== null ? ` (${buildDurationMs} ms)` : ''} - Ready to Flash
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
              Ready — Click Build to compile via {selectedBackend}
            </span>
          )}
        </div>

        <div className="text-[11px] font-mono text-slate-400 hidden sm:block">
          Backend: {selectedBackend} · 16px Orthogonal Grid
        </div>
      </div>
    </section>
  );
};
