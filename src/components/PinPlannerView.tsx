import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { getAvailableGpios, MCU_TARGETS } from '../data/mcuTargets';
import { resolvePinMappings } from '../engine/pinResolver';
import { DrcProblem, McuId, SchematicComponent, SchematicWire } from '../types/psoc';
import { ChipPackageSvg } from './ChipPackageSvg';

interface PinPlannerViewProps {
  mcuId: McuId;
  components: SchematicComponent[];
  wires: SchematicWire[];
  problems: DrcProblem[];
  selectedCompId: string | null;
  onSelectComp: (id: string | null) => void;
  onUpdateComp: (id: string, patch: Partial<SchematicComponent>) => void;
}

export const PinPlannerView: React.FC<PinPlannerViewProps> = ({
  mcuId,
  components,
  wires,
  problems,
  selectedCompId,
  onSelectComp,
  onUpdateComp,
}) => {
  const target = MCU_TARGETS[mcuId];
  const pinBindings = resolvePinMappings(mcuId, components, wires);
  const availableGpios = getAvailableGpios(mcuId);
  const selectedComp = components.find((c) => c.id === selectedCompId);

  return (
    <div className="flex-1 h-full bg-[#F8FAFC] p-5 overflow-hidden flex gap-5">
      {/* Left: Large Interactive Chip Package View */}
      <div className="w-[440px] bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col shrink-0 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-[14px] font-bold text-slate-900">
              {target.label} Package View
            </h2>
            <p className="text-[11.5px] text-slate-500">
              Click assigned pins to inspect, or click a free pad while selecting a Pin block
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            {target.packageType}
          </span>
        </div>

        <div className="flex-1 flex items-center justify-center p-2">
          <div className="w-full max-w-[390px]">
            <ChipPackageSvg
              mcuId={mcuId}
              components={components}
              wires={wires}
              problems={problems}
              selectedCompId={selectedCompId}
              onClickPin={(pin, assigned) => {
                if (assigned) {
                  onSelectComp(assigned.id);
                } else if (
                  pin.gpio !== undefined &&
                  !pin.capabilities.power &&
                  !pin.capabilities.flashPsramConflict &&
                  selectedComp &&
                  (selectedComp.type === 'Pin' || selectedComp.type === 'DAC')
                ) {
                  onUpdateComp(selectedComp.id, { gpio: pin.gpio });
                }
              }}
              compact={false}
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
          <span>Blue: Assigned</span>
          <span>Amber: Strapping / ADC2</span>
          <span>Red: Conflict</span>
        </div>
      </div>

      {/* Right: .cydwr Pin Assignment Matrix Table */}
      <div className="flex-1 bg-white border border-[#E2E8F0] rounded-xl flex flex-col overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-[14px] font-bold text-slate-900">
              I/O Pin Assignment Matrix (.cydwr)
            </h2>
            <p className="text-[11.5px] text-slate-500">
              Map schematic Pin components & peripheral pads to physical ESP32 GPIO Matrix pads
            </p>
          </div>
          <span className="text-[12px] font-mono text-slate-600 tabular-nums">
            {pinBindings.filter((b) => b.gpio !== undefined).length} / {pinBindings.length} Active Pins
          </span>
        </div>

        <div className="flex-1 overflow-y-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 z-10">
              <tr className="text-[11px] font-semibold text-slate-500">
                <th className="py-2.5 px-4">Schematic Pin</th>
                <th className="py-2.5 px-3">Alias / Connected Net</th>
                <th className="py-2.5 px-3">Mode</th>
                <th className="py-2.5 px-3">Physical GPIO</th>
                <th className="py-2.5 px-3">Pkg #</th>
                <th className="py-2.5 px-3">Hardware Capabilities</th>
                <th className="py-2.5 px-4">DRC Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[12px]">
              {pinBindings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No physical Pin blocks in this schematic yet. Add a Pin from the Component Catalog.
                  </td>
                </tr>
              ) : (
                pinBindings.map((binding) => {
                  const comp = components.find((c) => c.id === binding.compId);
                  if (!comp) return null;
                  const pinDef = binding.pinDef;
                  const pinProbs = problems.filter(
                    (p) =>
                      p.componentId === comp.id ||
                      (binding.gpio !== undefined && p.gpio === binding.gpio)
                  );
                  const hasErr = pinProbs.some((p) => p.severity === 'error');
                  const hasWarn = pinProbs.some((p) => p.severity === 'warning');

                  return (
                    <tr
                      key={binding.key}
                      onClick={() => onSelectComp(comp.id)}
                      className={`hover:bg-slate-50/80 cursor-pointer ${
                        selectedCompId === comp.id ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                        <div>{binding.instanceName}</div>
                        {binding.portId && (
                          <div className="text-[10px] font-normal text-slate-400">
                            port: .{binding.portId}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {binding.source === 'pin_block' ? (
                          <div className="space-y-1">
                            <input
                              type="text"
                              value={comp.signalAlias ?? ''}
                              placeholder="-"
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                onUpdateComp(comp.id, { signalAlias: e.target.value })
                              }
                              className="w-28 px-2 py-1 rounded border border-slate-200 font-mono text-[11px] bg-white outline-none focus:border-blue-500"
                            />
                            {binding.connectedPeripherals.length > 0 && (
                              <div className="font-mono text-[10px] text-slate-400 truncate max-w-[160px]">
                                → {binding.connectedPeripherals.join(', ')}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-500">
                            {binding.signalName}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {binding.source === 'pin_block' ? (
                          <select
                            value={String(comp.params.direction ?? 'Output')}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              onUpdateComp(comp.id, {
                                params: { ...comp.params, direction: e.target.value },
                              })
                            }
                            className="px-2 py-1 rounded border border-slate-200 text-[11.5px] bg-white outline-none"
                          >
                            <option value="Output">Output</option>
                            <option value="Input">Input</option>
                            <option value="Analog">Analog</option>
                            <option value="Bidirectional">Bidirectional</option>
                          </select>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-600">
                            {binding.direction}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={binding.gpio ?? ''}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const gVal =
                              e.target.value === ''
                                ? undefined
                                : Number(e.target.value);
                            if (binding.source === 'comp_pinmap' && binding.portId) {
                              const nextMap = { ...(comp.pinMap ?? {}) };
                              if (gVal === undefined) {
                                delete nextMap[binding.portId];
                              } else {
                                nextMap[binding.portId] = gVal;
                              }
                              onUpdateComp(comp.id, { pinMap: nextMap });
                            } else {
                              onUpdateComp(comp.id, { gpio: gVal });
                            }
                          }}
                          className="px-2 py-1 rounded border border-slate-200 font-mono text-[11.5px] bg-white outline-none focus:border-blue-500"
                        >
                          <option value="">Unassigned</option>
                          {availableGpios.map((g) => (
                            <option key={g} value={g}>
                              GPIO{g}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 tabular-nums">
                        {pinDef ? `P${pinDef.packagePin}` : '-'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                        {pinDef
                          ? [
                              pinDef.capabilities.adc,
                              pinDef.capabilities.touch ? 'Touch' : null,
                              pinDef.capabilities.rtcWake ? 'RTC' : null,
                              pinDef.capabilities.strapping ? 'Strapping' : null,
                              pinDef.capabilities.inputOnly ? 'Input-Only' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'GPIO Matrix'
                          : '-'}
                      </td>
                      <td className="py-2.5 px-4">
                        {hasErr ? (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-red-700">
                            <XCircle className="w-3.5 h-3.5" />
                            Conflict
                          </span>
                        ) : hasWarn ? (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-amber-700">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Caution
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Valid
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
