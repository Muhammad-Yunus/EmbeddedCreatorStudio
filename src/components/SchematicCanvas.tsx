import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  MousePointer2,
  GitCommitHorizontal,
  Crosshair,
  Search,
  LayoutGrid,
  FolderOpen,
  Cpu,
  Sliders,
  Settings,
  Plus,
  Minus,
  Maximize2,
  X,
  Trash2,
  Sparkles,
} from 'lucide-react';
import { CATALOG_CATEGORIES, COMPONENT_CATALOG } from '../data/componentCatalog';
import { EXAMPLE_TEMPLATES } from '../data/examples';
import {
  buildWirePoints,
  enforceOrthogonal,
  findJunctionDots,
  getDomainWireColor,
  getPortPosition,
  pointsToSvgPath,
  snapToGrid,
} from '../engine/router';
import {
  CanvasMode,
  LeftDockPanel,
  PortDef,
  SchematicComponent,
  SchematicWire,
  SimSignalState,
} from '../types/psoc';
import { SchematicBlock } from './SchematicBlock';
import { CatalogSymbolPreview } from './CatalogSymbolPreview';

interface SchematicCanvasProps {
  projectName: string;
  components: SchematicComponent[];
  wires: SchematicWire[];
  selectedCompId: string | null;
  selectedWireId: string | null;
  highlightedCompId: string | null;
  canvasMode: CanvasMode;
  onChangeMode: (mode: CanvasMode) => void;
  onSelectComp: (id: string | null) => void;
  onSelectWire: (id: string | null) => void;
  onMoveComp: (id: string, x: number, y: number) => void;
  onAddComponent: (type: string, x: number, y: number) => void;
  onAddWire: (
    fromCompId: string,
    fromPortId: string,
    toCompId: string,
    toPortId: string,
    domain: SchematicWire['domain']
  ) => void;
  onDeleteComp: (id: string) => void;
  onDeleteWire: (id: string) => void;
  onLoadExample: (exampleId: string) => void;
  leftDockPanel: LeftDockPanel;
  onToggleLeftDock: (panel: LeftDockPanel) => void;
  simActive: boolean;
  portStates: Record<string, SimSignalState>;
  onOpenSettingsModal: () => void;
}

export const SchematicCanvas: React.FC<SchematicCanvasProps> = ({
  projectName,
  components,
  wires,
  selectedCompId,
  selectedWireId,
  highlightedCompId,
  canvasMode,
  onChangeMode,
  onSelectComp,
  onSelectWire,
  onMoveComp,
  onAddComponent,
  onAddWire,
  onDeleteComp,
  onDeleteWire,
  onLoadExample,
  leftDockPanel,
  onToggleLeftDock,
  simActive,
  portStates,
  onOpenSettingsModal,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 48, y: 24 });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [draggingComp, setDraggingComp] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [panning, setPanning] = useState<{
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const [wireStart, setWireStart] = useState<{
    compId: string;
    port: PortDef;
  } | null>(null);
  const [cursorWorld, setCursorWorld] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [probeReadout, setProbeReadout] = useState<{
    x: number;
    y: number;
    title: string;
    value: string;
  } | null>(null);

  // Keyboard shortcuts: Cmd+K search, Escape cancel, Delete selected
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setWireStart(null);
        setProbeReadout(null);
        setSearchFocused(false);
        onChangeMode('select');
      } else if (
        (e.key === 'Delete' || e.key === 'Backspace') &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        if (selectedWireId) {
          onDeleteWire(selectedWireId);
        } else if (selectedCompId) {
          onDeleteComp(selectedCompId);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedCompId, selectedWireId, onDeleteComp, onDeleteWire, onChangeMode]);

  const compMap = useMemo(() => {
    const m = new Map<string, SchematicComponent>();
    for (const c of components) m.set(c.id, c);
    return m;
  }, [components]);

  const renderedWires = useMemo(() => {
    return wires.map((w) => {
      const pts = buildWirePoints(w, compMap);
      return {
        wire: w,
        pts,
        path: pointsToSvgPath(pts),
        color: getDomainWireColor(w.domain),
      };
    });
  }, [wires, compMap]);

  const junctionDots = useMemo(
    () => findJunctionDots(wires, compMap),
    [wires, compMap]
  );

  const clientToWorld = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleMouseDownCanvas = (e: React.MouseEvent) => {
    if (e.button === 0 || e.button === 1) {
      if (!draggingComp) {
        onSelectComp(null);
        onSelectWire(null);
        setProbeReadout(null);
        setPanning({
          startX: e.clientX,
          startY: e.clientY,
          origPanX: pan.x,
          origPanY: pan.y,
        });
      }
    }
  };

  const handleMouseDownBlock = (e: React.MouseEvent, compId: string) => {
    e.stopPropagation();
    if (canvasMode === 'probe') {
      const comp = compMap.get(compId);
      if (comp) {
        const activePorts = Object.entries(portStates)
          .filter(([k]) => k.startsWith(`${compId}:`))
          .map(([k, v]) => `${k.split(':')[1]}=${v.label}`)
          .join(', ');
        setProbeReadout({
          x: comp.x + 16,
          y: comp.y - 12,
          title: comp.instanceName,
          value: activePorts || (simActive ? 'Nominal (0V / Idle)' : 'Run Simulation to inspect live signals'),
        });
      }
      onSelectComp(compId);
      return;
    }

    onSelectComp(compId);
    onSelectWire(null);

    if (canvasMode === 'select') {
      const comp = compMap.get(compId);
      if (!comp) return;
      setDraggingComp({
        id: compId,
        startX: e.clientX,
        startY: e.clientY,
        origX: comp.x,
        origY: comp.y,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const world = clientToWorld(e.clientX, e.clientY);
    setCursorWorld({ x: snapToGrid(world.x, 16), y: snapToGrid(world.y, 16) });

    if (draggingComp) {
      const dx = (e.clientX - draggingComp.startX) / zoom;
      const dy = (e.clientY - draggingComp.startY) / zoom;
      onMoveComp(
        draggingComp.id,
        snapToGrid(draggingComp.origX + dx, 16),
        snapToGrid(draggingComp.origY + dy, 16)
      );
    } else if (panning) {
      setPan({
        x: panning.origPanX + (e.clientX - panning.startX),
        y: panning.origPanY + (e.clientY - panning.startY),
      });
    }
  };

  const handleMouseUp = () => {
    setDraggingComp(null);
    setPanning(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((z) => Math.min(2, Math.max(0.4, Number((z + delta).toFixed(2)))));
    } else {
      setPan((p) => ({ x: p.x - e.deltaX * 0.6, y: p.y - e.deltaY * 0.6 }));
    }
  };

  const handleClickPort = (_e: React.MouseEvent, compId: string, port: PortDef) => {
    if (canvasMode === 'probe') {
      const comp = compMap.get(compId);
      const pos = comp ? getPortPosition(comp, port.id) : null;
      const sig = portStates[`${compId}:${port.id}`];
      if (comp && pos) {
        setProbeReadout({
          x: pos.x,
          y: pos.y - 16,
          title: `${comp.instanceName}.${port.label}`,
          value: sig ? `${sig.label} (${sig.domain})` : simActive ? '0 (Low)' : 'Idle',
        });
      }
      return;
    }

    if (!wireStart) {
      setWireStart({ compId, port });
      if (canvasMode === 'select') {
        onChangeMode('wire');
      }
    } else {
      if (wireStart.compId === compId && wireStart.port.id === port.id) {
        setWireStart(null);
        return;
      }
      const domain =
        wireStart.port.domain === 'interrupt' || port.domain === 'interrupt'
          ? 'interrupt'
          : wireStart.port.domain === 'offchip' || port.domain === 'offchip'
          ? 'offchip'
          : wireStart.port.domain === 'analog' || port.domain === 'analog'
          ? 'analog'
          : wireStart.port.domain === 'comms' || port.domain === 'comms'
          ? 'comms'
          : 'digital';

      onAddWire(wireStart.compId, wireStart.port.id, compId, port.id, domain);
      setWireStart(null);
    }
  };

  const wirePreviewPath = useMemo(() => {
    if (!wireStart) return '';
    const comp = compMap.get(wireStart.compId);
    if (!comp) return '';
    const p = getPortPosition(comp, wireStart.port.id);
    if (!p) return '';
    const pts = enforceOrthogonal([
      { x: p.x, y: p.y },
      cursorWorld,
    ]);
    return pointsToSvgPath(pts);
  }, [wireStart, compMap, cursorWorld]);

  const handleDropCatalogType = (type: string) => {
    const rect = containerRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - pan.x) / zoom : 400;
    const cy = rect ? (rect.height / 2 - pan.y) / zoom : 250;
    onAddComponent(type, snapToGrid(cx - 64, 16), snapToGrid(cy - 48, 16));
    setSearchQuery('');
    setSearchFocused(false);
  };

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const all = Object.values(COMPONENT_CATALOG);
    if (!q) return all.slice(0, 10);
    return all.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const fitView = () => {
    if (components.length === 0) {
      setZoom(1);
      setPan({ x: 48, y: 24 });
      return;
    }
    setZoom(1);
    setPan({ x: 48, y: 24 });
  };

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDownCanvas}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onWheel={handleWheel}
      className={`relative flex-1 h-full overflow-hidden bg-[#F8FAFC] select-none ${
        canvasMode === 'wire'
          ? 'cursor-crosshair'
          : canvasMode === 'probe'
          ? 'cursor-help'
          : panning
          ? 'cursor-grabbing'
          : 'cursor-default'
      }`}
    >
      {/* Main Interactive Schematic SVG */}
      <svg className="w-full h-full block">
        <defs>
          <pattern
            id="psoc-dot-grid"
            x={pan.x % (16 * zoom)}
            y={pan.y % (16 * zoom)}
            width={16 * zoom}
            height={16 * zoom}
            patternUnits="userSpaceOnUse"
          >
            <circle cx={1 * zoom} cy={1 * zoom} r={Math.max(0.8, 1.05 * zoom)} fill="#CBD5E1" />
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill="url(#psoc-dot-grid)" />

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Orthogonal Wires */}
          {renderedWires.map(({ wire, path, color }) => {
            const isSelected = selectedWireId === wire.id;
            return (
              <g
                key={wire.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectWire(wire.id);
                  onSelectComp(null);
                  if (canvasMode === 'probe') {
                    const sig = portStates[`${wire.fromCompId}:${wire.fromPortId}`];
                    const mid = buildWirePoints(wire, compMap);
                    const pt = mid[Math.floor(mid.length / 2)] ?? { x: 200, y: 200 };
                    setProbeReadout({
                      x: pt.x,
                      y: pt.y - 16,
                      title: `Net: ${wire.fromPortId} → ${wire.toPortId}`,
                      value: sig
                        ? `${sig.label} (${wire.domain})`
                        : `Domain: ${wire.domain}`,
                    });
                  }
                }}
                className="cursor-pointer group"
              >
                {/* Wide invisible hit stroke */}
                <path d={path} fill="none" stroke="transparent" strokeWidth={12} />
                {/* Selected halo */}
                {isSelected && (
                  <path
                    d={path}
                    fill="none"
                    stroke="#3B82F6"
                    strokeOpacity={0.3}
                    strokeWidth={6}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                  />
                )}
                {/* Actual crisp orthogonal schematic trace */}
                <path
                  d={path}
                  fill="none"
                  stroke={color}
                  strokeWidth={isSelected ? 2.4 : 1.5}
                  strokeDasharray={wire.dashed ? '4 3' : undefined}
                  strokeLinejoin="miter"
                  strokeLinecap="square"
                />
              </g>
            );
          })}

          {/* Wire-in-progress preview */}
          {wireStart && wirePreviewPath && (
            <path
              d={wirePreviewPath}
              fill="none"
              stroke={getDomainWireColor(wireStart.port.domain)}
              strokeWidth={1.8}
              strokeDasharray="5 3"
            />
          )}

          {/* Solid T-Junction Dots */}
          {junctionDots.map((dot, idx) => (
            <circle
              key={`${dot.x}-${dot.y}-${idx}`}
              cx={dot.x}
              cy={dot.y}
              r={3.2}
              fill={dot.color}
            />
          ))}

          {/* Schematic Blocks */}
          {components.map((comp) => (
            <SchematicBlock
              key={comp.id}
              component={comp}
              selected={selectedCompId === comp.id}
              highlighted={highlightedCompId === comp.id}
              wireSourcePort={
                wireStart ? { compId: wireStart.compId, portId: wireStart.port.id } : null
              }
              simActive={simActive}
              portStates={portStates}
              onMouseDownBlock={handleMouseDownBlock}
              onClickPort={handleClickPort}
              onDoubleClickBlock={(id) => onSelectComp(id)}
            />
          ))}

          {/* Probe Floating Callout */}
          {probeReadout && (
            <g transform={`translate(${probeReadout.x}, ${probeReadout.y})`}>
              <rect
                x={0}
                y={-38}
                width={190}
                height={34}
                rx={6}
                fill="#0F172A"
                stroke="#334155"
                strokeWidth={1}
              />
              <text x={10} y={-22} className="font-mono text-[10px] font-semibold" fill="#94A3B8">
                {probeReadout.title}
              </text>
              <text x={10} y={-10} className="font-mono text-[10.5px] font-bold" fill="#34D399">
                {probeReadout.value}
              </text>
            </g>
          )}
        </g>
      </svg>

      {/* FLOATING TOP-LEFT PILL TOOLBAR */}
      <div className="absolute top-3.5 left-3.5 flex items-center gap-2 z-20">
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-1 flex items-center gap-0.5">
          <button
            onClick={() => {
              onChangeMode('select');
              setWireStart(null);
            }}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              canvasMode === 'select'
                ? 'bg-slate-100 text-slate-900 font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            Select
          </button>
          <button
            onClick={() => onChangeMode('wire')}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              canvasMode === 'wire'
                ? 'bg-blue-50 text-blue-700 font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <GitCommitHorizontal className="w-3.5 h-3.5" />
            Wire
          </button>
          <button
            onClick={() => {
              onChangeMode('probe');
              setWireStart(null);
            }}
            className={`px-2.5 py-1.5 rounded-md text-[12px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              canvasMode === 'probe'
                ? 'bg-emerald-50 text-emerald-700 font-semibold'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Probe
          </button>
        </div>

        {/* Quick Search Component Input */}
        <div className="relative">
          <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-[0_4px_12px_rgba(15,23,42,0.06)] h-[36px] px-3 flex items-center gap-2 w-60">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Quick Search components..."
              className="w-full text-[12px] text-slate-800 placeholder:text-slate-400 bg-transparent outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {searchFocused && (
            <div className="absolute left-0 mt-1.5 w-72 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-40 max-h-72 overflow-y-auto">
              <div className="px-3 py-1 text-[11px] font-semibold text-slate-400 flex items-center justify-between border-b border-slate-100">
                <span>Click to place on schematic</span>
                <button
                  onClick={() => setSearchFocused(false)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              {filteredCatalog.length === 0 ? (
                <div className="px-3 py-3 text-[12px] text-slate-500">No matching blocks.</div>
              ) : (
                filteredCatalog.map((item) => (
                  <button
                    key={item.type}
                    onClick={() => handleDropCatalogType(item.type)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CatalogSymbolPreview type={item.type} />
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-slate-800 truncate">
                          {item.title}
                        </div>
                        <div className="text-[10.5px] text-slate-500 truncate">
                          {item.espIdfDriver}
                        </div>
                      </div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Selected Wire / Block quick delete chip */}
        {(selectedWireId || selectedCompId) && (
          <button
            onClick={() => {
              if (selectedWireId) onDeleteWire(selectedWireId);
              else if (selectedCompId) onDeleteComp(selectedCompId);
            }}
            className="h-[36px] px-2.5 bg-white border border-red-200 text-red-600 hover:bg-red-50 rounded-lg shadow-[0_4px_12px_rgba(15,23,42,0.06)] text-[12px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        )}
      </div>

      {/* FLOATING MIDDLE-LEFT VERTICAL ICON DOCK */}
      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 bg-white border border-[#E2E8F0] rounded-xl shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-1.5 flex flex-col gap-1 z-20">
        {[
          { id: 'catalog' as const, icon: LayoutGrid, title: 'Component Catalog' },
          { id: 'explorer' as const, icon: FolderOpen, title: 'Workspace Explorer' },
          { id: 'examples' as const, icon: Cpu, title: 'Example Schematics (9 Presets)' },
          { id: 'dsp_logic' as const, icon: Sliders, title: 'ESP-DSP & Logic Primitives' },
          { id: 'settings' as const, icon: Settings, title: 'Settings' },
        ].map((item) => {
          const Icon = item.icon;
          const active = leftDockPanel === item.id;
          return (
            <button
              key={item.id}
              title={item.title}
              onClick={() => {
                if (item.id === 'settings') {
                  onOpenSettingsModal();
                } else {
                  onToggleLeftDock(active ? null : item.id);
                }
              }}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </div>

      {/* FLOATING LEFT DOCK EXPANDED DRAWER */}
      {leftDockPanel && leftDockPanel !== 'settings' && (
        <div className="absolute left-[68px] top-16 bottom-20 w-72 bg-white border border-[#E2E8F0] rounded-xl shadow-lg z-30 flex flex-col overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
            <span className="text-[12.5px] font-semibold text-slate-900">
              {leftDockPanel === 'catalog' && 'Component Catalog'}
              {leftDockPanel === 'explorer' && 'Workspace Explorer'}
              {leftDockPanel === 'examples' && 'Example Schematics'}
              {leftDockPanel === 'dsp_logic' && 'ESP-DSP & Logic Blocks'}
            </span>
            <button
              onClick={() => onToggleLeftDock(null)}
              className="text-slate-400 hover:text-slate-700 p-1 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {leftDockPanel === 'catalog' &&
              CATALOG_CATEGORIES.map((cat) => {
                const items = Object.values(COMPONENT_CATALOG).filter(
                  (c) => c.category === cat.id
                );
                return (
                  <div key={cat.id}>
                    <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                      {cat.label}
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {items.map((item) => (
                        <button
                          key={item.type}
                          onClick={() => handleDropCatalogType(item.type)}
                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-200/80 hover:border-blue-400 hover:bg-blue-50/40 text-left flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <CatalogSymbolPreview type={item.type} />
                            <div className="min-w-0">
                              <div className="text-[12px] font-medium text-slate-800 truncate">
                                {item.title}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 truncate">
                                {item.espIdfDriver}
                              </div>
                            </div>
                          </div>
                          <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

            {leftDockPanel === 'dsp_logic' && (
              <div className="space-y-1.5">
                {Object.values(COMPONENT_CATALOG)
                  .filter((c) => c.category === 'dsp' || c.category === 'logic')
                  .map((item) => (
                    <button
                      key={item.type}
                      onClick={() => handleDropCatalogType(item.type)}
                      className="w-full p-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <CatalogSymbolPreview type={item.type} />
                          <span className="text-[12px] font-semibold text-slate-800 truncate">
                            {item.title}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500 shrink-0">
                          {item.category.toUpperCase()}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">{item.description}</p>
                    </button>
                  ))}
              </div>
            )}

            {leftDockPanel === 'examples' && (
              <div className="space-y-2">
                {EXAMPLE_TEMPLATES.map((ex, idx) => (
                  <button
                    key={ex.id}
                    onClick={() => {
                      onLoadExample(ex.id);
                      onToggleLeftDock(null);
                    }}
                    className="w-full p-2.5 rounded-lg border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-700">
                      <Sparkles className="w-3 h-3" />
                      Example {idx + 1}
                    </div>
                    <div className="text-[12.5px] font-semibold text-slate-900 mt-0.5">
                      {ex.name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {ex.subtitle}
                    </div>
                  </button>
                ))}
              </div>
            )}

            {leftDockPanel === 'explorer' && (
              <div className="space-y-2 text-[12px]">
                <div className="font-semibold text-slate-800 font-mono">{projectName}/</div>
                <div className="pl-3 space-y-1 border-l border-slate-200">
                  <div className="font-mono text-blue-700 font-medium">TopDesign.cysch</div>
                  <div className="font-mono text-slate-600">{projectName}.cydwr</div>
                  <div className="font-mono text-slate-500">platformio.ini</div>
                  <div className="font-mono text-slate-500">src/main.cpp</div>
                  <div className="pt-2 text-[11px] font-semibold text-slate-400">
                    Active Instances ({components.length})
                  </div>
                  {components.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onSelectComp(c.id)}
                      className={`w-full text-left px-2 py-1 rounded font-mono text-[11px] flex items-center justify-between cursor-pointer ${
                        selectedCompId === c.id
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span>{c.instanceName}</span>
                      <span className="text-[10px] text-slate-400">
                        {c.gpio !== undefined ? `GPIO${c.gpio}` : c.type}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* FLOATING BOTTOM-LEFT MINIMAP & ZOOM CARD */}
      <div className="absolute bottom-3.5 left-3.5 flex items-end gap-2.5 z-20">
        {/* Vertical Zoom Pill */}
        <div className="bg-white border border-[#E2E8F0] rounded-lg shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-1 flex flex-col items-center gap-1">
          <button
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
            title="Zoom In"
            className="w-7 h-7 rounded hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
            title="Zoom Out"
            className="w-7 h-7 rounded hover:bg-slate-100 text-slate-700 flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={fitView}
            title="Reset Zoom 100%"
            className="px-1 py-0.5 text-[10px] font-mono font-semibold text-slate-600 hover:text-slate-900 cursor-pointer tabular-nums"
          >
            {Math.round(zoom * 100)}%
          </button>
        </div>

        {/* Live Miniature Minimap */}
        <div
          onClick={fitView}
          title="Click to reset viewport"
          className="w-36 h-24 bg-white border border-[#E2E8F0] rounded-lg shadow-[0_4px_12px_rgba(15,23,42,0.06)] p-1.5 cursor-pointer hidden sm:block"
        >
          <div className="w-full h-full bg-[#F8FAFC] border border-slate-200/80 rounded overflow-hidden relative">
            <svg viewBox="0 0 1120 620" className="w-full h-full">
              {renderedWires.map(({ wire, path, color }) => (
                <path key={wire.id} d={path} fill="none" stroke={color} strokeWidth={3} />
              ))}
              {components.map((c) => {
                const def = COMPONENT_CATALOG[c.type];
                if (!def) return null;
                return (
                  <rect
                    key={c.id}
                    x={c.x}
                    y={c.y}
                    width={def.width}
                    height={def.height}
                    fill={def.headerColor}
                    stroke="#475569"
                    strokeWidth={3}
                  />
                );
              })}
            </svg>
            <Maximize2 className="w-2.5 h-2.5 text-slate-400 absolute bottom-1 right-1" />
          </div>
        </div>
      </div>
    </div>
  );
};
