import React, { useState, useRef, useEffect } from 'react';
import {
  Code2,
  Hammer,
  Usb,
  Download,
  Settings,
  ChevronDown,
  Check,
  LayoutGrid,
  Cpu,
  FileCode2,
  FolderOpen,
  Server,
} from 'lucide-react';
import { MCU_LIST, MCU_TARGETS } from '../data/mcuTargets';
import { BackendInfo, BuildBackendId, McuId, ViewTab } from '../types/psoc';

interface TopBarProps {
  projectName: string;
  onRenameProject: (name: string) => void;
  targetMcu: McuId;
  onChangeMcu: (mcu: McuId) => void;
  selectedBackend: BuildBackendId;
  backends: BackendInfo[];
  onChangeBackend: (backend: BuildBackendId) => void;
  activeView: ViewTab;
  onChangeView: (view: ViewTab) => void;
  onGenerateCode: () => void;
  onBuildProject: () => void;
  onWebSerialFlash: () => void;
  onExportZip: () => void;
  onOpenSettings: () => void;
  onOpenExamples: () => void;
  isBuilding: boolean;
  serialConnected: boolean;
}

export const TopBar: React.FC<TopBarProps> = ({
  projectName,
  onRenameProject,
  targetMcu,
  onChangeMcu,
  selectedBackend,
  backends,
  onChangeBackend,
  activeView,
  onChangeView,
  onGenerateCode,
  onBuildProject,
  onWebSerialFlash,
  onExportZip,
  onOpenSettings,
  onOpenExamples,
  isBuilding,
  serialConnected,
}) => {
  const [mcuOpen, setMcuOpen] = useState(false);
  const [backendOpen, setBackendOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(projectName);
  const mcuRef = useRef<HTMLDivElement>(null);
  const backendRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftName(projectName);
  }, [projectName]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (mcuRef.current && !mcuRef.current.contains(e.target as Node)) {
        setMcuOpen(false);
      }
      if (backendRef.current && !backendRef.current.contains(e.target as Node)) {
        setBackendOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const currentMcu = MCU_TARGETS[targetMcu];
  const buildBtnLabel =
    selectedBackend === 'platformio-cli'
      ? 'Build (PlatformIO)'
      : selectedBackend === 'espidf-cmake'
      ? 'Build (ESP-IDF)'
      : 'Build (C++ SDK)';

  return (
    <header className="h-[52px] bg-white border-b border-[#E2E8F0] px-3.5 flex items-center justify-between gap-2.5 shrink-0 z-30 select-none">
      {/* Left Zone: Logo + Title + Project Breadcrumb */}
      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-slate-900 flex items-center justify-center text-white shadow-xs">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="6" y="6" width="12" height="12" rx="2" />
              <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
              <circle cx="12" cy="12" r="2" fill="currentColor" />
            </svg>
          </div>
          <span className="text-[14px] font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Embedded Creator Studio
          </span>
        </div>

        <span className="text-slate-300 text-sm hidden md:inline shrink-0">/</span>

        <div className="hidden md:flex items-center gap-1 text-[12px] text-slate-600 min-w-0 overflow-hidden">
          {editingName ? (
            <input
              autoFocus
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={() => {
                setEditingName(false);
                if (draftName.trim()) onRenameProject(draftName.trim());
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setEditingName(false);
                  if (draftName.trim()) onRenameProject(draftName.trim());
                }
              }}
              className="font-mono text-[12px] px-1.5 py-0.5 border border-blue-500 rounded bg-white text-slate-900 outline-none w-32"
            />
          ) : (
            <button
              onClick={() => setEditingName(true)}
              title="Click to rename project"
              className="font-medium text-slate-700 hover:text-slate-900 truncate max-w-[140px] cursor-pointer"
            >
              {projectName}
            </button>
          )}
          <button
            onClick={onOpenExamples}
            title="Switch Example Template"
            className="text-slate-400 hover:text-slate-700 p-0.5 rounded cursor-pointer shrink-0"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <span className="text-slate-300 hidden 2xl:inline shrink-0">/</span>
          <span className="font-mono text-slate-500 whitespace-nowrap hidden 2xl:inline shrink-0">
            TopDesign.cysch
          </span>
          <span className="ml-1 hidden 2xl:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-full whitespace-nowrap shrink-0">
            <Check className="w-3 h-3" />
            Saved
          </span>
        </div>
      </div>

      {/* Center Zone: Target MCU Selector + Segmented View Switcher */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Target MCU Pill Dropdown */}
        <div className="relative" ref={mcuRef}>
          <button
            onClick={() => setMcuOpen((v) => !v)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-slate-50/80 hover:bg-slate-100 flex items-center gap-1.5 text-[12px] font-medium text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Cpu className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500 hidden lg:inline">Target:</span>
            <span className="font-semibold text-slate-900">{currentMcu.label}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {mcuOpen && (
            <div className="absolute left-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-50">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                Select ESP32 Target Silicon
              </div>
              {MCU_LIST.map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    onChangeMcu(m.id);
                    setMcuOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left flex items-center justify-between text-[12px] hover:bg-slate-50 cursor-pointer ${
                    m.id === targetMcu ? 'bg-blue-50/60 text-blue-700 font-semibold' : 'text-slate-700'
                  }`}
                >
                  <div>
                    <div>{m.label}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {m.pioBoard} · {m.cpuFreqMhz}MHz
                    </div>
                  </div>
                  {m.id === targetMcu && <Check className="w-3.5 h-3.5 text-blue-600" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Segmented View Switcher */}
        <div className="flex items-center p-0.5 bg-slate-100 border border-slate-200/80 rounded-lg">
          <button
            onClick={() => onChangeView('design')}
            className={`px-2.5 py-1 text-[12px] font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'design'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Design
          </button>
          <button
            onClick={() => onChangeView('pin_planner')}
            className={`px-2.5 py-1 text-[12px] font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'pin_planner'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            Pin Planner
          </button>
          <button
            onClick={() => onChangeView('code')}
            className={`px-2.5 py-1 text-[12px] font-medium rounded-md flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeView === 'code'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            Code
          </button>
        </div>
      </div>

      {/* Right Zone: Actions + Backend Selector */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={onGenerateCode}
          className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Code2 className="w-3.5 h-3.5 text-slate-500" />
          <span className="hidden xl:inline">Generate Code</span>
        </button>

        {/* Split Build + Backend Selector */}
        <div className="relative flex items-center" ref={backendRef}>
          <button
            onClick={onBuildProject}
            disabled={isBuilding}
            className="h-8 px-3 rounded-l-lg bg-[#1E293B] hover:bg-slate-800 disabled:opacity-60 text-white text-[12px] font-medium flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap cursor-pointer"
          >
            <Hammer className={`w-3.5 h-3.5 ${isBuilding ? 'animate-spin' : ''}`} />
            {isBuilding ? 'Compiling...' : buildBtnLabel}
          </button>
          <button
            onClick={() => setBackendOpen((v) => !v)}
            title="Select Build Backend"
            className="h-8 px-1.5 rounded-r-lg bg-[#1E293B] hover:bg-slate-800 border-l border-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {backendOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-80 bg-white border border-slate-200 rounded-lg shadow-lg py-1.5 z-50">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5" />
                Select Compiler Build Backend
              </div>
              {backends.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    onChangeBackend(b.id);
                    setBackendOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left hover:bg-slate-50 flex items-start justify-between gap-2 cursor-pointer ${
                    b.id === selectedBackend ? 'bg-blue-50/60' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[12px] font-semibold ${
                          b.id === selectedBackend ? 'text-blue-700' : 'text-slate-800'
                        }`}
                      >
                        {b.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                      {b.description}
                    </div>
                    <div className="text-[10.5px] font-mono mt-1">
                      {b.available ? (
                        <span className="text-emerald-700 font-semibold">
                          Installed ({b.version || b.binaryPath})
                        </span>
                      ) : (
                        <span className="text-amber-700">
                          Not on host PATH (export .zip for local CLI)
                        </span>
                      )}
                    </div>
                  </div>
                  {b.id === selectedBackend && (
                    <Check className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={onWebSerialFlash}
          className={`h-8 px-2.5 rounded-lg border text-[12px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            serialConnected
              ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
          }`}
        >
          <Usb className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">
            {serialConnected ? 'Serial Connected' : 'Web Serial Flash'}
          </span>
        </button>

        <button
          onClick={onExportZip}
          title="Download Project Archive (.zip)"
          className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onOpenExamples}
          title="Load Example Templates"
          className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer hidden xl:flex"
        >
          <FolderOpen className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onOpenSettings}
          title="Workspace Settings"
          className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
