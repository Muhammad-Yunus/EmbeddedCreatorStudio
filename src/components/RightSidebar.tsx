import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Trash2, Copy } from 'lucide-react';
import { COMPONENT_CATALOG } from '../data/componentCatalog';
import { getAvailableGpios, getPinDefByGpio } from '../data/mcuTargets';
import { DrcProblem, McuId, McuPinDef, SchematicComponent } from '../types/psoc';
import { ChipPackageSvg } from './ChipPackageSvg';

interface RightSidebarProps {
  mcuId: McuId;
  components: SchematicComponent[];
  problems: DrcProblem[];
  selectedCompId: string | null;
  onSelectComp: (id: string | null) => void;
  onUpdateComp: (id: string, patch: Partial<SchematicComponent>) => void;
  onDeleteComp: (id: string) => void;
  onDuplicateComp: (id: string) => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  mcuId,
  components,
  problems,
  selectedCompId,
  onSelectComp,
  onUpdateComp,
  onDeleteComp,
  onDuplicateComp,
}) => {
  const [propsExpanded, setPropsExpanded] = useState(true);
  const selectedComp =
    components.find((c) => c.id === selectedCompId) ??
    components.find((c) => c.type === 'PWM') ??
    components[0] ??
    null;

  const def = selectedComp ? COMPONENT_CATALOG[selectedComp.type] : null;
  const availableGpios = getAvailableGpios(mcuId);

  const handleClickPackagePin = (_pin: McuPinDef, assignedComp?: SchematicComponent) => {
    if (assignedComp) {
      onSelectComp(assignedComp.id);
    }
  };

  const getSummaryLine = (comp: SchematicComponent) => {
    if (comp.type === 'PWM') {
      const ch = String(comp.params.channel ?? 'LEDC_CHANNEL_0').replace('LEDC_CHANNEL_', 'LEDC_CH');
      const khz = (Number(comp.params.freqHz ?? 25000) / 1000).toFixed(0);
      return `${comp.instanceName} [${ch}, ${khz} kHz, ${comp.params.resolutionBits ?? '10-bit'}]`;
    }
    if (comp.type === 'Pin') {
      return `${comp.instanceName} [GPIO${comp.gpio ?? '?'}, ${comp.params.direction ?? 'Output'}]`;
    }
    if (comp.type === 'Clock') {
      return `${comp.instanceName} [${comp.params.freqLabel ?? '10 kHz'}]`;
    }
    return `${comp.instanceName} [${comp.type}]`;
  };

  return (
    <aside className="w-[280px] bg-white border-l border-[#E2E8F0] flex flex-col shrink-0 overflow-hidden select-none z-10">
      {/* Top Half: Pin Planner / Chip View */}
      <div className="p-3 border-b border-[#E2E8F0]">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-[12.5px] font-semibold text-slate-900">
            Pin Planner / Chip View
          </h2>
          <span className="text-[10.5px] font-mono text-slate-400">
            {components.filter((c) => c.gpio !== undefined).length} pins
          </span>
        </div>

        <div className="w-full max-w-[250px] mx-auto">
          <ChipPackageSvg
            mcuId={mcuId}
            components={components}
            problems={problems}
            selectedCompId={selectedCompId}
            onClickPin={handleClickPackagePin}
            compact
          />
        </div>
      </div>

      {/* Bottom Half: Component Properties */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <button
          onClick={() => setPropsExpanded((v) => !v)}
          className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
        >
          <span className="text-[12.5px] font-semibold text-slate-900">
            Component Properties
          </span>
          {propsExpanded ? (
            <ChevronDown className="w-4 h-4 text-slate-500" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-500" />
          )}
        </button>

        {propsExpanded && selectedComp && def && (
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* Compact Summary Box matching reference screenshot */}
            <div className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 font-mono text-[11px] font-medium text-slate-800 truncate">
              {getSummaryLine(selectedComp)}
            </div>

            {/* Instance Name */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-slate-500">
                Instance Name
              </label>
              <input
                type="text"
                value={selectedComp.instanceName}
                onChange={(e) =>
                  onUpdateComp(selectedComp.id, { instanceName: e.target.value })
                }
                className="w-full h-8 px-2.5 rounded-md border border-slate-200 text-[12px] font-mono text-slate-900 focus:border-blue-500 outline-none"
              />
            </div>

            {/* GPIO Assignment for Physical Pins */}
            {selectedComp.type === 'Pin' && (
              <>
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Assigned GPIO Pin
                  </label>
                  <select
                    value={selectedComp.gpio ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdateComp(selectedComp.id, {
                        gpio: val === '' ? undefined : Number(val),
                      });
                    }}
                    className="w-full h-8 px-2 rounded-md border border-slate-200 text-[12px] font-mono text-slate-900 bg-white focus:border-blue-500 outline-none"
                  >
                    <option value="">-- Unassigned --</option>
                    {availableGpios.map((g) => {
                      const pDef = getPinDefByGpio(mcuId, g);
                      const cap = pDef?.capabilities.adc
                        ? ` (${pDef.capabilities.adc})`
                        : pDef?.capabilities.strapping
                        ? ' (Strapping)'
                        : pDef?.capabilities.flashPsramConflict
                        ? ' (SPI Flash!)'
                        : '';
                      return (
                        <option key={g} value={g}>
                          GPIO{g}
                          {cap}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Signal Alias (Net Tag)
                  </label>
                  <input
                    type="text"
                    value={selectedComp.signalAlias ?? ''}
                    placeholder="e.g. LED_RED"
                    onChange={(e) =>
                      onUpdateComp(selectedComp.id, { signalAlias: e.target.value })
                    }
                    className="w-full h-8 px-2.5 rounded-md border border-slate-200 text-[12px] font-mono text-slate-900 focus:border-blue-500 outline-none"
                  />
                </div>
              </>
            )}

            {/* Dynamic Component Parameters */}
            {def.params.map((param) => {
              const val = selectedComp.params[param.key] ?? param.defaultValue;
              return (
                <div key={param.key} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-500">
                      {param.label}
                    </label>
                    {param.unit && (
                      <span className="text-[10px] font-mono text-slate-400">
                        {param.unit}
                      </span>
                    )}
                  </div>

                  {param.type === 'select' && (
                    <select
                      value={String(val)}
                      onChange={(e) =>
                        onUpdateComp(selectedComp.id, {
                          params: { ...selectedComp.params, [param.key]: e.target.value },
                        })
                      }
                      className="w-full h-8 px-2 rounded-md border border-slate-200 text-[12px] font-mono text-slate-900 bg-white focus:border-blue-500 outline-none"
                    >
                      {param.options?.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  )}

                  {param.type === 'number' && (
                    <input
                      type="number"
                      min={param.min}
                      max={param.max}
                      value={Number(val)}
                      onChange={(e) =>
                        onUpdateComp(selectedComp.id, {
                          params: {
                            ...selectedComp.params,
                            [param.key]: Number(e.target.value),
                          },
                        })
                      }
                      className="w-full h-8 px-2.5 rounded-md border border-slate-200 text-[12px] font-mono text-slate-900 focus:border-blue-500 outline-none tabular-nums"
                    />
                  )}

                  {param.type === 'text' && (
                    <input
                      type="text"
                      value={String(val)}
                      onChange={(e) =>
                        onUpdateComp(selectedComp.id, {
                          params: { ...selectedComp.params, [param.key]: e.target.value },
                        })
                      }
                      className="w-full h-8 px-2.5 rounded-md border border-slate-200 text-[12px] font-mono text-slate-900 focus:border-blue-500 outline-none"
                    />
                  )}

                  {param.type === 'boolean' && (
                    <label className="flex items-center gap-2 text-[12px] text-slate-700 cursor-pointer pt-0.5">
                      <input
                        type="checkbox"
                        checked={Boolean(val)}
                        onChange={(e) =>
                          onUpdateComp(selectedComp.id, {
                            params: {
                              ...selectedComp.params,
                              [param.key]: e.target.checked,
                            },
                          })
                        }
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Enabled</span>
                    </label>
                  )}
                </div>
              );
            })}

            {/* Driver Reference & Actions */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="text-[10.5px] text-slate-400 font-mono">
                ESP-IDF: {def.espIdfDriver}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onDuplicateComp(selectedComp.id)}
                  className="flex-1 h-7 px-2 rounded border border-slate-200 hover:bg-slate-50 text-[11px] font-medium text-slate-700 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  Duplicate
                </button>
                <button
                  onClick={() => onDeleteComp(selectedComp.id)}
                  className="flex-1 h-7 px-2 rounded border border-red-200 hover:bg-red-50 text-[11px] font-medium text-red-600 flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
