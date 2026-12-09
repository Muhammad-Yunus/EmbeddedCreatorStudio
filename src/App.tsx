import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import { X, Sparkles, Check } from 'lucide-react';
import { COMPONENT_CATALOG } from './data/componentCatalog';
import { EXAMPLE_TEMPLATES } from './data/examples';
import { MCU_TARGETS } from './data/mcuTargets';
import { generatePlatformIoProject } from './engine/codegen';
import { estimateResources, runElectricalDrc } from './engine/drc';
import {
  connectWebSerial,
  evaluateSimulationStep,
  isWebSerialSupported,
  SimInputs,
} from './engine/simulator';
import {
  BackendInfo,
  BottomTab,
  BuildBackendId,
  BuildResponse,
  CanvasMode,
  DrcProblem,
  LeftDockPanel,
  McuId,
  SchematicComponent,
  SchematicWire,
  SimSignalState,
  TelemetrySample,
  ViewTab,
} from './types/psoc';
import { TopBar } from './components/TopBar';
import { SchematicCanvas } from './components/SchematicCanvas';
import { RightSidebar } from './components/RightSidebar';
import { PinPlannerView } from './components/PinPlannerView';
import { CodeExplorerView } from './components/CodeExplorerView';
import { BottomDrawer } from './components/BottomDrawer';
import { WebSerialModal } from './components/WebSerialModal';

const STORAGE_KEY = 'embedded_creator_studio_workspace_v2';

const DEFAULT_BACKENDS: BackendInfo[] = [
  {
    id: 'gpp-sdk',
    label: 'ESP32 C++ SDK Compiler (g++ + size)',
    description:
      'Compiles and links all generated peripheral C++ drivers against ESP-IDF/Arduino headers on the build server',
    available: true,
  },
  {
    id: 'platformio-cli',
    label: 'PlatformIO Core CLI (pio run)',
    description:
      'Full Xtensa/RISC-V PlatformIO firmware compilation producing flashable .bin',
    available: false,
  },
  {
    id: 'espidf-cmake',
    label: 'ESP-IDF CMake (idf.py build)',
    description:
      'Native Espressif IoT Development Framework CMake build pipeline',
    available: false,
  },
];

export default function App() {
  const defaultEx = EXAMPLE_TEMPLATES[0];

  const loadInitial = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.components) && Array.isArray(parsed.wires)) {
          return parsed as {
            projectName: string;
            targetMcu: McuId;
            selectedBackend?: BuildBackendId;
            userLoopBody?: string;
            components: SchematicComponent[];
            wires: SchematicWire[];
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      projectName: defaultEx.projectName,
      targetMcu: defaultEx.targetMcu,
      selectedBackend: 'gpp-sdk' as BuildBackendId,
      userLoopBody: undefined,
      components: defaultEx.components,
      wires: defaultEx.wires,
    };
  };

  const initial = useMemo(loadInitial, []);

  const [projectName, setProjectName] = useState<string>(initial.projectName);
  const [targetMcu, setTargetMcu] = useState<McuId>(initial.targetMcu);
  const [selectedBackend, setSelectedBackend] = useState<BuildBackendId>(
    initial.selectedBackend ?? 'gpp-sdk'
  );
  const [backends, setBackends] = useState<BackendInfo[]>(DEFAULT_BACKENDS);
  const [userLoopBody, setUserLoopBody] = useState<string | undefined>(
    initial.userLoopBody
  );
  const [components, setComponents] = useState<SchematicComponent[]>(initial.components);
  const [wires, setWires] = useState<SchematicWire[]>(initial.wires);

  const [activeView, setActiveView] = useState<ViewTab>('design');
  const [canvasMode, setCanvasMode] = useState<CanvasMode>('select');
  const [leftDockPanel, setLeftDockPanel] = useState<LeftDockPanel>(null);
  const [selectedCompId, setSelectedCompId] = useState<string | null>(null);
  const [selectedWireId, setSelectedWireId] = useState<string | null>(null);
  const [highlightedCompId, setHighlightedCompId] = useState<string | null>(null);

  const [bottomTab, setBottomTab] = useState<BottomTab>('terminal');
  const [bottomCollapsed, setBottomCollapsed] = useState<boolean>(false);
  const [buildStatus, setBuildStatus] = useState<'idle' | 'building' | 'success' | 'failed'>('idle');
  const [buildDurationMs, setBuildDurationMs] = useState<number | null>(null);
  const [measuredMetrics, setMeasuredMetrics] = useState<{
    flashUsedBytes: number;
    sramUsedBytes: number;
    textBytes: number;
    dataBytes: number;
    bssBytes: number;
  } | null>(null);
  const [compilerProblems, setCompilerProblems] = useState<DrcProblem[]>([]);

  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    `Target: ${MCU_TARGETS[initial.targetMcu].label} | Backend: ${initial.selectedBackend ?? 'gpp-sdk'}`,
    'Click "Build" to synthesize C++ firmware from the schematic and compile on the build server.',
  ]);
  const [outputLogs, setOutputLogs] = useState<string[]>([
    '[TopDesign] Loaded schematic netlist and validated ESP32 GPIO Matrix mappings.',
  ]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [examplesModalOpen, setExamplesModalOpen] = useState(false);
  const [webSerialModalOpen, setWebSerialModalOpen] = useState(false);
  const [compiledImages, setCompiledImages] = useState<
    import('./types/psoc').FirmwareImageSegment[] | null
  >(null);
  const [autoCodegen, setAutoCodegen] = useState(true);

  // Simulator & Web Serial state
  const [simRunning, setSimRunning] = useState(false);
  const [simInputs, setSimInputs] = useState<SimInputs>({
    controlRegBits: 1,
    adcPotVolts: 1.65,
    thermistorTempC: 25,
    touchPressed0: false,
    touchPressed1: false,
  });
  const [portStates, setPortStates] = useState<Record<string, SimSignalState>>({});
  const [telemetryHistory, setTelemetryHistory] = useState<TelemetrySample[]>([]);
  const simTickRef = useRef(0);

  const [serialConnected, setSerialConnected] = useState(false);
  const [serialLogs, setSerialLogs] = useState<string[]>([]);
  const serialHandleRef = useRef<{
    close: () => Promise<void>;
    write: (text: string) => Promise<void>;
  } | null>(null);

  // Probe real host toolchains from Express backend on mount
  useEffect(() => {
    fetch('/api/backends')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { backends?: BackendInfo[] } | null) => {
        if (data?.backends && Array.isArray(data.backends)) {
          setBackends(data.backends);
          // Auto-select platformio-cli if installed natively, else gpp-sdk if available
          const pio = data.backends.find((b) => b.id === 'platformio-cli' && b.available);
          const gpp = data.backends.find((b) => b.id === 'gpp-sdk' && b.available);
          setSelectedBackend((curr) => {
            const currAvail = data.backends!.find((b) => b.id === curr)?.available;
            if (currAvail) return curr;
            if (pio) return 'platformio-cli';
            if (gpp) return 'gpp-sdk';
            return curr;
          });
        }
      })
      .catch(() => {
        // offline static fallback
      });
  }, []);

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          projectName,
          targetMcu,
          selectedBackend,
          userLoopBody,
          components,
          wires,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [projectName, targetMcu, selectedBackend, userLoopBody, components, wires]);

  // Real-time Electrical DRC + Compiler Diagnostics & Resource Estimation
  const drcProblems = useMemo(
    () => runElectricalDrc(targetMcu, components, wires),
    [targetMcu, components, wires]
  );

  const problems = useMemo(
    () => [...drcProblems, ...compilerProblems],
    [drcProblems, compilerProblems]
  );

  const resources = useMemo(
    () => estimateResources(targetMcu, components),
    [targetMcu, components]
  );

  // Generated Project Files (PlatformIO or ESP-IDF CMake depending on selected backend)
  const [generatedFiles, setGeneratedFiles] = useState(() =>
    generatePlatformIoProject(
      initial.projectName,
      initial.targetMcu,
      initial.components,
      initial.wires,
      initial.userLoopBody,
      initial.selectedBackend ?? 'gpp-sdk'
    )
  );

  useEffect(() => {
    if (autoCodegen) {
      setGeneratedFiles(
        generatePlatformIoProject(
          projectName,
          targetMcu,
          components,
          wires,
          userLoopBody,
          selectedBackend
        )
      );
    }
  }, [autoCodegen, projectName, targetMcu, components, wires, userLoopBody, selectedBackend]);

  // Browser Signal Simulator loop
  useEffect(() => {
    if (!simRunning) return;
    const id = window.setInterval(() => {
      simTickRef.current += 0.15;
      const res = evaluateSimulationStep(
        simTickRef.current,
        components,
        wires,
        simInputs
      );
      setPortStates(res.portStates);
      setTelemetryHistory((prev) => [...prev.slice(-48), res.sample]);
    }, 140);
    return () => window.clearInterval(id);
  }, [simRunning, components, wires, simInputs]);

  // Component CRUD
  const handleMoveComp = useCallback((id: string, x: number, y: number) => {
    setComponents((prev) =>
      prev.map((c) => (c.id === id ? { ...c, x, y } : c))
    );
    setBuildStatus('idle');
  }, []);

  const handleUpdateComp = useCallback(
    (id: string, patch: Partial<SchematicComponent>) => {
      setComponents((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...patch } : c))
      );
      setBuildStatus('idle');
    },
    []
  );

  const handleAddComponent = useCallback((type: string, x: number, y: number) => {
    const def = COMPONENT_CATALOG[type];
    if (!def) return;

    setComponents((prev) => {
      const existingCount = prev.filter((c) => c.type === type).length;
      const instanceName = `${def.defaultInstancePrefix}_${existingCount + 1}`;
      const params: Record<string, string | number | boolean> = {};
      for (const p of def.params) {
        params[p.key] = p.defaultValue;
      }

      const newComp: SchematicComponent = {
        id: `comp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        type,
        instanceName,
        x,
        y,
        params,
        gpio: type === 'Pin' ? 21 : undefined,
      };
      setSelectedCompId(newComp.id);
      return [...prev, newComp];
    });
    setBuildStatus('idle');
  }, []);

  const handleDuplicateComp = useCallback((id: string) => {
    setComponents((prev) => {
      const orig = prev.find((c) => c.id === id);
      if (!orig) return prev;
      const copy: SchematicComponent = {
        ...orig,
        id: `comp_${Date.now()}`,
        instanceName: `${orig.instanceName}_copy`,
        x: orig.x + 32,
        y: orig.y + 32,
        gpio: undefined,
      };
      setSelectedCompId(copy.id);
      return [...prev, copy];
    });
    setBuildStatus('idle');
  }, []);

  const handleDeleteComp = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
    setWires((prev) =>
      prev.filter((w) => w.fromCompId !== id && w.toCompId !== id)
    );
    setSelectedCompId((curr) => (curr === id ? null : curr));
    setBuildStatus('idle');
  }, []);

  const handleAddWire = useCallback(
    (
      fromCompId: string,
      fromPortId: string,
      toCompId: string,
      toPortId: string,
      domain: SchematicWire['domain']
    ) => {
      const newWire: SchematicWire = {
        id: `w_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        fromCompId,
        fromPortId,
        toCompId,
        toPortId,
        domain,
      };
      setWires((prev) => [...prev, newWire]);
      setSelectedWireId(newWire.id);
      setBuildStatus('idle');
    },
    []
  );

  const handleDeleteWire = useCallback((id: string) => {
    setWires((prev) => prev.filter((w) => w.id !== id));
    setSelectedWireId((curr) => (curr === id ? null : curr));
    setBuildStatus('idle');
  }, []);

  const handleLoadExample = useCallback((exampleId: string) => {
    const ex = EXAMPLE_TEMPLATES.find((e) => e.id === exampleId);
    if (!ex) return;
    setProjectName(ex.projectName);
    setTargetMcu(ex.targetMcu);
    setComponents(ex.components);
    setWires(ex.wires);
    setUserLoopBody(undefined);
    setSelectedCompId(null);
    setSelectedWireId(null);
    setCompilerProblems([]);
    setMeasuredMetrics(null);
    setBuildStatus('idle');
    setTerminalLogs([
      `Loaded schematic preset: ${ex.name} (${ex.components.length} blocks, ${ex.wires.length} nets)`,
      'Click "Build" to compile generated C++ code against the selected backend.',
    ]);
  }, []);

  const handleGenerateCode = () => {
    const files = generatePlatformIoProject(
      projectName,
      targetMcu,
      components,
      wires,
      userLoopBody,
      selectedBackend
    );
    setGeneratedFiles(files);
    setOutputLogs((prev) => [
      ...prev.slice(-12),
      `[Codegen ${new Date().toLocaleTimeString()}] Synthesized ${files.length} files for ${MCU_TARGETS[targetMcu].shortLabel} (${selectedBackend}).`,
    ]);
    setActiveView('code');
  };

  const handleBuildProject = async () => {
    setBuildStatus('building');
    setBottomCollapsed(false);
    setBottomTab('terminal');
    setCompilerProblems([]);

    const files = generatePlatformIoProject(
      projectName,
      targetMcu,
      components,
      wires,
      userLoopBody,
      selectedBackend
    );
    setGeneratedFiles(files);

    const drcErrs = drcProblems.filter((p) => p.severity === 'error');
    if (drcErrs.length > 0) {
      setBuildStatus('failed');
      setTerminalLogs([
        `Pre-compile DRC check failed for ${MCU_TARGETS[targetMcu].label}:`,
        ...drcErrs.map((e) => `  ERROR: ${e.message}`),
        'Fix Electrical DRC errors in Pin Planner / Schematic before building.',
      ]);
      return;
    }

    setTerminalLogs([
      `Dispatching ${files.length} synthesized files to build backend: ${selectedBackend}...`,
    ]);

    try {
      const resp = await fetch('/api/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectName,
          targetMcu,
          backend: selectedBackend,
          files: files.map((f) => ({ path: f.path, content: f.content })),
        }),
      });

      const result = (await resp.json()) as BuildResponse;
      setTerminalLogs(result.logs);
      setBuildDurationMs(result.durationMs);

      if (result.diagnostics && result.diagnostics.length > 0) {
        setCompilerProblems(
          result.diagnostics.map((d, idx) => ({
            id: `cc_diag_${idx}`,
            severity: d.severity === 'note' ? 'info' : d.severity,
            instanceName: `${d.file}:${d.line}`,
            message: `${d.file}:${d.line}:${d.column} — ${d.message}`,
            suggestion: 'Inspect generated file or User Loop code in the Code tab.',
          }))
        );
      }

      if (result.metrics) {
        setMeasuredMetrics(result.metrics);
      }

      if (result.firmwareImages && result.firmwareImages.length > 0) {
        setCompiledImages(result.firmwareImages);
      } else {
        setCompiledImages(null);
      }

      if (result.success) {
        setBuildStatus('success');
        setSimRunning(true);
        setOutputLogs((prev) => [
          ...prev.slice(-12),
          `[Build ${new Date().toLocaleTimeString()}] Backend ${result.backend} compiled ${
            result.metrics?.compiledFiles ?? files.length
          } unit(s) in ${result.durationMs} ms.`,
        ]);
      } else {
        setBuildStatus('failed');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Build request failed';
      setBuildStatus('failed');
      setTerminalLogs((prev) => [
        ...prev,
        `ERROR: Could not reach /api/build server (${msg}).`,
      ]);
    }
  };

  const handleExportZip = async () => {
    const files = generatePlatformIoProject(
      projectName,
      targetMcu,
      components,
      wires,
      userLoopBody,
      selectedBackend
    );
    setGeneratedFiles(files);
    const zip = new JSZip();
    for (const f of files) {
      zip.file(f.path, f.content);
    }
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectName}_${selectedBackend}.zip`;
    a.click();
    URL.revokeObjectURL(url);
    setOutputLogs((prev) => [
      ...prev.slice(-10),
      `[Export] Downloaded ${projectName}_${selectedBackend}.zip (${files.length} files).`,
    ]);
  };

  const handleToggleSerialMonitor = async () => {
    if (serialConnected && serialHandleRef.current) {
      await serialHandleRef.current.close();
      serialHandleRef.current = null;
      setSerialConnected(false);
      setSerialLogs((prev) => [...prev, '[Web Serial] Disconnected.']);
      return;
    }

    setBottomCollapsed(false);
    setBottomTab('telemetry');

    if (!isWebSerialSupported()) {
      setSerialLogs((prev) => [
        ...prev,
        '[Web Serial] Browser does not expose navigator.serial. Use Chrome/Edge or run the Signal Simulator.',
      ]);
      setSimRunning(true);
      return;
    }

    try {
      const handle = await connectWebSerial((line) => {
        setSerialLogs((prev) => [...prev.slice(-50), line]);
      });
      serialHandleRef.current = handle;
      setSerialConnected(true);
      setSerialLogs((prev) => [
        ...prev,
        `[Web Serial] Connected at 115200 baud to ${MCU_TARGETS[targetMcu].shortLabel}.`,
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Port selection cancelled';
      setSerialLogs((prev) => [...prev, `[Web Serial] ${msg}`]);
    }
  };

  const handleWebSerialFlash = () => {
    setWebSerialModalOpen(true);
  };

  const handleFocusProblem = (compId?: string) => {
    if (!compId) {
      setActiveView('code');
      return;
    }
    setActiveView('design');
    setSelectedCompId(compId);
    setHighlightedCompId(compId);
    setTimeout(() => setHighlightedCompId(null), 2000);
  };

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#F8FAFC] text-slate-900">
      {/* Top 52px Studio Bar */}
      <TopBar
        projectName={projectName}
        onRenameProject={setProjectName}
        targetMcu={targetMcu}
        onChangeMcu={(m) => {
          setTargetMcu(m);
          setBuildStatus('idle');
        }}
        selectedBackend={selectedBackend}
        backends={backends}
        onChangeBackend={(b) => {
          setSelectedBackend(b);
          setBuildStatus('idle');
        }}
        activeView={activeView}
        onChangeView={setActiveView}
        onGenerateCode={handleGenerateCode}
        onBuildProject={handleBuildProject}
        onWebSerialFlash={handleWebSerialFlash}
        onExportZip={handleExportZip}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExamples={() => setExamplesModalOpen(true)}
        isBuilding={buildStatus === 'building'}
        serialConnected={serialConnected}
      />

      {/* Main Workspace Viewport */}
      <main className="flex-1 flex min-h-0 overflow-hidden">
        {activeView === 'design' && (
          <>
            <SchematicCanvas
              projectName={projectName}
              components={components}
              wires={wires}
              selectedCompId={selectedCompId}
              selectedWireId={selectedWireId}
              highlightedCompId={highlightedCompId}
              canvasMode={canvasMode}
              onChangeMode={setCanvasMode}
              onSelectComp={setSelectedCompId}
              onSelectWire={setSelectedWireId}
              onMoveComp={handleMoveComp}
              onAddComponent={handleAddComponent}
              onAddWire={handleAddWire}
              onDeleteComp={handleDeleteComp}
              onDeleteWire={handleDeleteWire}
              onLoadExample={handleLoadExample}
              leftDockPanel={leftDockPanel}
              onToggleLeftDock={setLeftDockPanel}
              simActive={simRunning}
              portStates={portStates}
              onOpenSettingsModal={() => setSettingsOpen(true)}
            />
            <RightSidebar
              mcuId={targetMcu}
              components={components}
              wires={wires}
              problems={problems}
              selectedCompId={selectedCompId}
              onSelectComp={setSelectedCompId}
              onUpdateComp={handleUpdateComp}
              onDeleteComp={handleDeleteComp}
              onDuplicateComp={handleDuplicateComp}
            />
          </>
        )}

        {activeView === 'pin_planner' && (
          <PinPlannerView
            mcuId={targetMcu}
            components={components}
            wires={wires}
            problems={problems}
            selectedCompId={selectedCompId}
            onSelectComp={setSelectedCompId}
            onUpdateComp={handleUpdateComp}
          />
        )}

        {activeView === 'code' && (
          <CodeExplorerView
            projectName={projectName}
            selectedBackend={selectedBackend}
            files={generatedFiles}
            userLoopBody={userLoopBody}
            onChangeUserLoopBody={(body) => {
              setUserLoopBody(body);
              setBuildStatus('idle');
            }}
            onRegenerate={handleGenerateCode}
            onExportZip={handleExportZip}
          />
        )}
      </main>

      {/* Bottom Collapsible Output / Terminal / Problems / Live Telemetry Drawer */}
      <BottomDrawer
        mcuId={targetMcu}
        selectedBackend={selectedBackend}
        activeTab={bottomTab}
        onChangeTab={setBottomTab}
        collapsed={bottomCollapsed}
        onToggleCollapse={() => setBottomCollapsed((v) => !v)}
        terminalLogs={terminalLogs}
        outputLogs={outputLogs}
        problems={problems}
        resources={resources}
        measuredMetrics={measuredMetrics}
        buildStatus={buildStatus}
        buildDurationMs={buildDurationMs}
        onFocusProblem={handleFocusProblem}
        simRunning={simRunning}
        onToggleSim={() => setSimRunning((v) => !v)}
        simInputs={simInputs}
        onChangeSimInputs={(patch) => setSimInputs((p) => ({ ...p, ...patch }))}
        telemetryHistory={telemetryHistory}
        serialConnected={serialConnected}
        serialLogs={serialLogs}
        onSendSerial={(cmd) => {
          serialHandleRef.current?.write(`${cmd}\n`);
          setSerialLogs((prev) => [...prev, `> ${cmd}`]);
        }}
      />

      {/* Example Templates Modal */}
      {examplesModalOpen && (
        <div
          onClick={() => setExamplesModalOpen(false)}
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-[14px] font-bold text-slate-900">
                  Built-In ESP32 TopDesign Examples
                </h3>
                <p className="text-[12px] text-slate-500">
                  Switch between reference hardware architectures with full C++ codegen & build
                </p>
              </div>
              <button
                onClick={() => setExamplesModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[65vh] overflow-y-auto">
              {EXAMPLE_TEMPLATES.map((ex, i) => {
                const isActive = projectName === ex.projectName;
                return (
                  <button
                    key={ex.id}
                    onClick={() => {
                      handleLoadExample(ex.id);
                      setExamplesModalOpen(false);
                    }}
                    className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-blue-500 bg-blue-50/40'
                        : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700">
                        <Sparkles className="w-3 h-3" />
                        Example {i + 1} · {MCU_TARGETS[ex.targetMcu].shortLabel}
                      </span>
                      {isActive && <Check className="w-4 h-4 text-blue-600" />}
                    </div>
                    <div className="text-[13px] font-bold text-slate-900 mt-1">
                      {ex.name}
                    </div>
                    <div className="text-[11.5px] text-slate-500 mt-1 leading-snug">
                      {ex.subtitle}
                    </div>
                    <div className="mt-2 font-mono text-[10.5px] text-slate-400">
                      {ex.components.length} blocks · {ex.wires.length} orthogonal nets
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Workspace Settings Modal */}
      {settingsOpen && (
        <div
          onClick={() => setSettingsOpen(false)}
          className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-slate-900">
                Studio & Compiler Settings
              </h3>
              <button
                onClick={() => setSettingsOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-[12.5px]">
              <div className="space-y-1.5">
                <label className="block font-semibold text-slate-800">
                  Active Build Backend
                </label>
                <select
                  value={selectedBackend}
                  onChange={(e) => {
                    setSelectedBackend(e.target.value as BuildBackendId);
                    setBuildStatus('idle');
                  }}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 text-[12px] bg-white outline-none focus:border-blue-500"
                >
                  {backends.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label} {b.available ? '(Available)' : '(CLI not on host)'}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-slate-100">
                <div>
                  <div className="font-semibold text-slate-800">
                    Continuous Netlist-to-C++ Synthesis
                  </div>
                  <div className="text-[11.5px] text-slate-500">
                    Automatically regenerate source files on schematic edit
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={autoCodegen}
                  onChange={(e) => setAutoCodegen(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
              </label>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-800">
                    Reset Workspace to Default Example
                  </div>
                  <div className="text-[11.5px] text-slate-500">
                    Restores Example 1 Mixed-Signal TopDesign.cysch
                  </div>
                </div>
                <button
                  onClick={() => {
                    handleLoadExample(EXAMPLE_TEMPLATES[0].id);
                    setSettingsOpen(false);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-medium text-slate-700 cursor-pointer"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      <WebSerialModal
        open={webSerialModalOpen}
        onClose={() => setWebSerialModalOpen(false)}
        projectName={projectName}
        targetMcu={targetMcu}
        selectedBackend={selectedBackend}
        compiledImages={compiledImages}
        serialConnected={serialConnected}
        serialLogs={serialLogs}
        onToggleMonitor={handleToggleSerialMonitor}
        onSendSerial={(cmd) => {
          serialHandleRef.current?.write(`${cmd}\n`);
          setSerialLogs((prev) => [...prev, `> ${cmd}`]);
        }}
        onExportZip={handleExportZip}
      />
    </div>
  );
}
