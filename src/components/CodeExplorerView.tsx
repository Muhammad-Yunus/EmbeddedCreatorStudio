import React, { useState, useEffect } from 'react';
import {
  FileCode2,
  Copy,
  Check,
  Download,
  RefreshCw,
  Folder,
  FileText,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import { BuildBackendId, GeneratedFile } from '../types/psoc';

interface CodeExplorerViewProps {
  projectName: string;
  selectedBackend: BuildBackendId;
  files: GeneratedFile[];
  userLoopBody: string | undefined;
  onChangeUserLoopBody: (body: string | undefined) => void;
  onRegenerate: () => void;
  onExportZip: () => void;
}

export const CodeExplorerView: React.FC<CodeExplorerViewProps> = ({
  projectName,
  selectedBackend,
  files,
  userLoopBody,
  onChangeUserLoopBody,
  onRegenerate,
  onExportZip,
}) => {
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path === 'src/main.cpp')?.path ?? files[0]?.path ?? ''
  );
  const [copied, setCopied] = useState(false);
  const [editingMainLoop, setEditingMainLoop] = useState(false);
  const [draftLoop, setDraftLoop] = useState('');

  const activeFile =
    files.find((f) => f.path === selectedPath) ?? files[0] ?? null;

  useEffect(() => {
    if (activeFile && activeFile.path === 'src/main.cpp') {
      const match = activeFile.content.match(
        /\/\* USER CODE BEGIN LOOP \*\/\n([\s\S]*?)\n\s*\/\* USER CODE END LOOP \*\//
      );
      if (match) {
        setDraftLoop(match[1]);
      }
    }
  }, [activeFile]);

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const renderHighlightedLine = (line: string) => {
    const trimmed = line.trim();
    if (
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith(';') ||
      trimmed.startsWith('# ')
    ) {
      return <span className="text-slate-400 italic">{line}</span>;
    }
    if (
      trimmed.startsWith('#include') ||
      trimmed.startsWith('#define') ||
      trimmed.startsWith('#pragma') ||
      trimmed.startsWith('#ifndef') ||
      trimmed.startsWith('#endif')
    ) {
      return <span className="text-purple-700 font-medium">{line}</span>;
    }
    if (trimmed.startsWith('[')) {
      return <span className="text-blue-700 font-semibold">{line}</span>;
    }
    return <span className="text-slate-800">{line}</span>;
  };

  const isMainCpp = activeFile?.path === 'src/main.cpp';

  return (
    <div className="flex-1 h-full bg-[#F8FAFC] flex overflow-hidden">
      {/* Left File Explorer */}
      <div className="w-64 bg-white border-r border-[#E2E8F0] flex flex-col shrink-0">
        <div className="px-3.5 py-3 border-b border-slate-100 flex items-center justify-between">
          <div>
            <div className="text-[12.5px] font-bold text-slate-900">
              {selectedBackend === 'espidf-cmake'
                ? 'ESP-IDF Workspace'
                : 'PlatformIO Workspace'}
            </div>
            <div className="text-[11px] font-mono text-slate-500 truncate">
              {projectName}
            </div>
          </div>
          <button
            onClick={onRegenerate}
            title="Regenerate from Netlist"
            className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5" />
            Generated Files ({files.length})
          </div>

          {files.map((file) => {
            const isSelected = activeFile?.path === file.path;
            return (
              <button
                key={file.path}
                onClick={() => {
                  setSelectedPath(file.path);
                  setEditingMainLoop(false);
                }}
                className={`w-full px-2.5 py-1.5 rounded-md text-left font-mono text-[11.5px] flex items-center gap-2 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {file.language === 'ini' || file.language === 'cmake' ? (
                  <FileText className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                ) : (
                  <FileCode2 className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                )}
                <span className="truncate">{file.path}</span>
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-100">
          <button
            onClick={onExportZip}
            className="w-full h-8 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Project .zip
          </button>
        </div>
      </div>

      {/* Right Code Viewer / Editable User Loop */}
      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        {activeFile ? (
          <>
            <div className="h-11 px-4 border-b border-[#E2E8F0] flex items-center justify-between bg-slate-50/50 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[12.5px] font-semibold text-slate-900">
                  {activeFile.path}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  · {activeFile.content.split('\n').length} lines
                </span>
              </div>

              <div className="flex items-center gap-2">
                {isMainCpp && !editingMainLoop && (
                  <button
                    onClick={() => setEditingMainLoop(true)}
                    className="h-7 px-2.5 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-[11.5px] font-medium text-blue-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit User Loop
                  </button>
                )}
                {isMainCpp && userLoopBody !== undefined && (
                  <button
                    onClick={() => {
                      onChangeUserLoopBody(undefined);
                      setEditingMainLoop(false);
                    }}
                    title="Reset loop() to schematic auto-generated template"
                    className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11.5px] font-medium text-slate-600 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset Template
                  </button>
                )}
                <button
                  onClick={handleCopy}
                  className="h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11.5px] font-medium text-slate-700 flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>

            {isMainCpp && editingMainLoop ? (
              <div className="flex-1 flex flex-col p-4 gap-3 bg-slate-50/40">
                <div className="flex items-center justify-between">
                  <div className="text-[12px] text-slate-600">
                    Editing <code className="font-mono text-slate-900">loop()</code> inside{' '}
                    <code className="font-mono text-blue-700">/* USER CODE BEGIN LOOP */</code>. Changes are preserved when regenerating the schematic and compiled by the Build backend.
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditingMainLoop(false)}
                      className="h-7 px-3 rounded border border-slate-200 bg-white text-[12px] font-medium text-slate-600 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        onChangeUserLoopBody(draftLoop);
                        setEditingMainLoop(false);
                      }}
                      className="h-7 px-3 rounded bg-slate-900 text-white text-[12px] font-medium cursor-pointer"
                    >
                      Save User Code
                    </button>
                  </div>
                </div>
                <textarea
                  value={draftLoop}
                  onChange={(e) => setDraftLoop(e.target.value)}
                  spellCheck={false}
                  className="flex-1 w-full p-4 rounded-lg border border-slate-300 font-mono text-[12.5px] leading-6 text-slate-900 bg-white outline-none focus:border-blue-500 resize-none"
                />
              </div>
            ) : (
              <div className="flex-1 overflow-auto p-4 font-mono text-[12px] leading-6 bg-[#FFFFFF]">
                <table className="w-full border-collapse">
                  <tbody>
                    {activeFile.content.split('\n').map((line, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/70">
                        <td className="w-10 pr-4 text-right text-slate-300 select-none tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="whitespace-pre">{renderHighlightedLine(line)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-slate-400 text-sm">
            No generated files available.
          </div>
        )}
      </div>
    </div>
  );
};
