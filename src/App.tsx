import React, { useEffect, useState } from 'react';
import { useCircuitStore } from './store/useCircuitStore';
import { ExpressionPanel } from './components/panels/ExpressionPanel';
import { SettingsPanel } from './components/panels/SettingsPanel';
import { BottomPanel } from './components/panels/BottomPanel';
import { CircuitCanvas } from './components/canvas/CircuitCanvas';
import { ExportModal } from './components/modals/ExportModal';
import { ValidationModal } from './components/modals/ValidationModal';
import { validateLogisimClassicCircuit } from './core/export/logisimClassicValidator';
import {
  Cpu,
  Moon,
  Sun,
  FileCode,
  HelpCircle,
  FolderPlus,
  Info,
  LayoutGrid,
  Lock,
  Unlock,
} from 'lucide-react';

const App: React.FC = () => {
  const {
    theme,
    setTheme,
    clearCircuit,
    setExpression,
    generateOriginal,
    isFullscreenCanvas,
    isLeftPanelHidden,
    isRightPanelHidden,
    isBottomPanelHidden,
    isLayoutLocked,
    setPanelHidden,
    setLayoutLocked,
    resetLayout,
    circuit,
    reLayout,
    setVisualStyles,
  } = useCircuitStore();

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isValidationModalOpen, setIsValidationModalOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isLayoutMenuOpen, setIsLayoutMenuOpen] = useState(false);

  // Initialize a default circuit on first load
  useEffect(() => {
    setExpression('F = A.B + C');
    generateOriginal();
  }, [setExpression, generateOriginal]);

  // Synchronize HTML dark class based on state theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const handleNewCircuit = () => {
    if (window.confirm('Are you sure you want to start a new project? This will clear the active canvas.')) {
      clearCircuit();
      setExpression('');
    }
  };

  const triggerExportWorkflow = () => {
    const report = validateLogisimClassicCircuit(circuit);
    const issues = [...report.errors, ...report.warnings];
    if (issues.length > 0) {
      setIsValidationModalOpen(true);
    } else {
      setIsExportModalOpen(true);
    }
  };

  const handleAutoFixAndExport = () => {
    setVisualStyles({ gateSpacing: 100 });
    reLayout();
    setIsValidationModalOpen(false);
    setIsExportModalOpen(true);
  };

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden select-none transition-colors duration-200 ${
      theme === 'dark' ? 'bg-[#020617] text-[#f8fafc]' : 'bg-[#f8fafc] text-[#0f172a]'
    }`}>
      {/* Top Navbar */}
      {!isFullscreenCanvas && (
        <header className={`h-16 flex items-center justify-between px-6 shrink-0 z-40 border-b ${
          theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
        }`}>
          {/* Logo / Title */}
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-600 rounded-xl shadow-lg shadow-blue-600/20 text-white flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight m-0">CircuitCraft</h1>
              <p className={`text-[10px] font-semibold tracking-wider uppercase ${
                theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
              }`}>Logisim Logic Compiler</p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center space-x-3">
            <button
              onClick={handleNewCircuit}
              className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                theme === 'dark'
                  ? 'bg-[#111827] hover:bg-[#1e293b] text-[#f8fafc] border-[#1e293b]'
                  : 'bg-white hover:bg-slate-50 text-[#0f172a] border-[#e2e8f0]'
              }`}
            >
              <FolderPlus className="w-4 h-4" />
              <span>New Circuit</span>
            </button>
            <button
              onClick={triggerExportWorkflow}
              className="flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer"
            >
              <FileCode className="w-4 h-4" />
              <span>Export .circ</span>
            </button>

            <div className={`w-px h-6 mx-1 ${theme === 'dark' ? 'bg-[#1e293b]' : 'bg-[#e2e8f0]'}`} />

            {/* Theme Toggle */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className={`p-2 rounded-xl border transition-all ${
                theme === 'dark'
                  ? 'bg-[#111827] hover:bg-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc] border-[#1e293b]'
                  : 'bg-white hover:bg-slate-50 text-[#64748b] hover:text-[#0f172a] border-[#e2e8f0]'
              }`}
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Layout Options Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsLayoutMenuOpen(!isLayoutMenuOpen)}
                className={`p-2 rounded-xl border transition-all ${
                  isLayoutMenuOpen
                    ? 'bg-blue-600/10 border-blue-500/30 text-blue-500'
                    : theme === 'dark'
                      ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc] border-[#1e293b]'
                      : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a] border-[#e2e8f0]'
                }`}
                title="Workspace Layout Settings"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>

              {isLayoutMenuOpen && (
                <div className={`absolute right-0 mt-3 w-56 rounded-2xl shadow-2xl p-4 z-50 border space-y-3.5 text-left ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}>
                  <div className="text-xs font-bold text-blue-500 uppercase tracking-wider">
                    Workspace Layout
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center space-x-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!isLeftPanelHidden}
                        onChange={() => setPanelHidden({ left: !isLeftPanelHidden })}
                        className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
                      />
                      <span>Show Left Panel</span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!isRightPanelHidden}
                        onChange={() => setPanelHidden({ right: !isRightPanelHidden })}
                        className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
                      />
                      <span>Show Right Panel</span>
                    </label>
                    <label className="flex items-center space-x-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!isBottomPanelHidden}
                        onChange={() => setPanelHidden({ bottom: !isBottomPanelHidden })}
                        className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
                      />
                      <span>Show Bottom Panel</span>
                    </label>
                  </div>

                  <hr className={theme === 'dark' ? 'border-[#1e293b]' : 'border-[#e2e8f0]'} />

                  <div className="space-y-2">
                    <button
                      onClick={() => setLayoutLocked(!isLayoutLocked)}
                      className={`w-full py-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
                        isLayoutLocked
                          ? 'bg-amber-600/10 text-amber-500 border-amber-500/20'
                          : theme === 'dark'
                            ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
                            : 'bg-white border-[#e2e8f0] text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isLayoutLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      <span>{isLayoutLocked ? 'Unlock Dragging' : 'Lock Panel Sizes'}</span>
                    </button>
                    <button
                      onClick={resetLayout}
                      className="w-full py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-500 rounded-xl text-xs font-bold transition-all cursor-pointer text-center"
                    >
                      Reset Workspace
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Help Dropdown Trigger */}
            <div className="relative">
              <button
                onClick={() => setIsHelpOpen(!isHelpOpen)}
                className={`p-2 rounded-xl border transition-all ${
                  isHelpOpen
                    ? 'bg-blue-600/10 border-blue-500/30 text-blue-500'
                    : theme === 'dark'
                      ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
                      : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
                }`}
                title="View Help Guide"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              {/* Help Modal Popup */}
              {isHelpOpen && (
                <div className={`absolute right-0 mt-3 w-80 rounded-2xl shadow-2xl p-4 z-50 border space-y-3 text-left ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}>
                  <div className="flex items-center space-x-2 text-blue-500 font-bold text-xs uppercase tracking-wider">
                    <Info className="w-4 h-4" />
                    <span>Quick Syntax Guide</span>
                  </div>
                  <div className={`text-xs space-y-2 leading-relaxed ${
                    theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
                  }`}>
                    <p>CircuitCraft parses Boolean algebra strings and compiles logic diagrams instantly.</p>
                    <div className={`grid grid-cols-2 gap-2 font-mono text-[11px] p-2.5 rounded-xl border ${
                      theme === 'dark' ? 'bg-[#020617] border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
                    }`}>
                      <div className="font-bold text-blue-500">AND</div>
                      <div className="opacity-80">AND, &amp;, ., AB</div>
                      <div className="font-bold text-blue-500">OR</div>
                      <div className="opacity-80">OR, |, +</div>
                      <div className="font-bold text-blue-500">NOT</div>
                      <div className="opacity-80">NOT, !, ~, A'</div>
                      <div className="font-bold text-blue-500">XOR</div>
                      <div className="opacity-80">XOR, ^</div>
                      <div className="font-bold text-blue-500">NAND/NOR</div>
                      <div className="opacity-80">NAND, NOR</div>
                    </div>
                    <p className="text-[10px] opacity-70">
                      Example: <code className="text-blue-500 font-bold px-1 py-0.5 rounded">F = A.B + C&apos;</code>
                    </p>
                  </div>
                  <button
                    onClick={() => setIsHelpOpen(false)}
                    className="w-full text-center py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-all"
                  >
                    Close Help
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Workspace Frame */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Expression builder */}
        {!isFullscreenCanvas && <ExpressionPanel />}

        {/* Center Simulation Canvas wrapper */}
        <main className="flex-1 h-full relative">
          <CircuitCanvas />
        </main>

        {/* Right Settings and tool manager */}
        {!isFullscreenCanvas && <SettingsPanel />}
      </div>

      {/* Bottom Truth Table & Row simulators */}
      {!isFullscreenCanvas && <BottomPanel />}

      {/* Exporter modal settings */}
      <ExportModal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} />

      {/* Validation modal warnings */}
      <ValidationModal
        isOpen={isValidationModalOpen}
        onClose={() => setIsValidationModalOpen(false)}
        onExportAnyway={() => {
          setIsValidationModalOpen(false);
          setIsExportModalOpen(true);
        }}
        onAutoFix={handleAutoFixAndExport}
      />
    </div>
  );
};

export default App;
