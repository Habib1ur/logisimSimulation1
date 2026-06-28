import React, { useEffect, useState } from 'react';
import { useCircuitStore } from './store/useCircuitStore';
import { ExpressionPanel } from './components/panels/ExpressionPanel';
import { SettingsPanel } from './components/panels/SettingsPanel';
import { BottomPanel } from './components/panels/BottomPanel';
import { CircuitCanvas } from './components/canvas/CircuitCanvas';
import { ExportModal } from './components/modals/ExportModal';
import {
  Cpu,
  Moon,
  Sun,
  FileCode,
  HelpCircle,
  FolderPlus,
  Info,
} from 'lucide-react';

const App: React.FC = () => {
  const {
    theme,
    setTheme,
    clearCircuit,
    setExpression,
    generateOriginal,
    isFullscreenCanvas,
  } = useCircuitStore();

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);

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

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden select-none transition-colors duration-200 ${
      theme === 'dark' ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
    }`}>
      {/* Top Navbar (hidden in fullscreen focus mode) */}
      {!isFullscreenCanvas && (
        <header className="h-14 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-6 shrink-0 z-40">
          {/* Logo */}
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-indigo-600 rounded-xl shadow-lg shadow-indigo-600/30 text-white flex items-center justify-center">
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold tracking-wide text-slate-100 m-0">CircuitCraft</h1>
              <p className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase">Logisim Logic Compiler</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handleNewCircuit}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-lg text-xs font-semibold border border-slate-700/50 transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New Circuit</span>
            </button>
            <button
              onClick={() => setIsExportModalOpen(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-md transition-colors cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span>Export .circ</span>
            </button>

            <div className="w-px h-6 bg-slate-800 mx-1" />

            {/* Theme Toggle */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="p-2 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white rounded-lg transition-colors border border-slate-750"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Help Dropdown Trigger */}
            <div className="relative">
              <button
                onClick={() => setIsHelpOpen(!isHelpOpen)}
                className={`p-2 rounded-lg border transition-colors ${
                  isHelpOpen
                    ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400'
                    : 'bg-slate-800 border-slate-750 text-slate-400 hover:text-white'
                }`}
                title="View Help Guide"
              >
                <HelpCircle className="w-4 h-4" />
              </button>

              {/* Help Modal Popup */}
              {isHelpOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-4 z-50 space-y-3 text-left">
                  <div className="flex items-center space-x-2 text-indigo-400 font-bold text-xs uppercase tracking-wider">
                    <Info className="w-4 h-4" />
                    <span>Quick Syntax Guide</span>
                  </div>
                  <div className="text-[11px] text-slate-400 space-y-2 leading-relaxed font-sans">
                    <p>CircuitCraft parses standard Boolean algebra strings and compiles visual logic diagrams instantly.</p>
                    <div className="grid grid-cols-2 gap-1 font-mono text-[10px] bg-slate-950/40 p-2 rounded-lg border border-slate-850">
                      <div className="text-slate-300 font-bold">AND</div>
                      <div className="text-slate-500">AND, &amp;, ., AB</div>
                      <div className="text-slate-300 font-bold">OR</div>
                      <div className="text-slate-500">OR, |, +</div>
                      <div className="text-slate-300 font-bold">NOT</div>
                      <div className="text-slate-500">NOT, !, ~, A'</div>
                      <div className="text-slate-300 font-bold">XOR</div>
                      <div className="text-slate-500">XOR, ^</div>
                      <div className="text-slate-300 font-bold">NAND/NOR</div>
                      <div className="text-slate-500">NAND, NOR</div>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      Example: <code className="text-indigo-300 font-bold text-[9px] bg-slate-800 px-1 py-0.5 rounded">F = A.B + C&apos;</code>
                    </p>
                    <p className="text-xs text-indigo-400 font-semibold border-t border-slate-800 pt-2 text-center">
                      Tested and optimized for Logisim Classic 2.7.1
                    </p>
                  </div>
                  <button
                    onClick={() => setIsHelpOpen(false)}
                    className="w-full text-center py-1 bg-slate-800 text-slate-300 rounded-lg text-[10px] hover:text-white transition-colors"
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
        {!isFullscreenCanvas && <SettingsPanel onOpenExportModal={() => setIsExportModalOpen(true)} />}
      </div>

      {/* Bottom Truth Table & Row simulators */}
      {!isFullscreenCanvas && <BottomPanel />}

      {/* Exporter modal settings */}
      <ExportModal isOpen={isExportModalOpen} onClose={() => setIsExportModalOpen(false)} />
    </div>
  );
};

export default App;
