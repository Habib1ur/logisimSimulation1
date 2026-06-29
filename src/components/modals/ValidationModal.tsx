import React from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { validateLogisimClassicCircuit } from '../../core/export/logisimClassicValidator';
import { AlertTriangle, X } from 'lucide-react';

interface ValidationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExportAnyway: () => void;
  onAutoFix: () => void;
}

export const ValidationModal: React.FC<ValidationModalProps> = ({
  isOpen,
  onClose,
  onExportAnyway,
  onAutoFix,
}) => {
  const { circuit, theme } = useCircuitStore();

  if (!isOpen) return null;

  const report = validateLogisimClassicCircuit(circuit);
  const issues = [...report.errors, ...report.warnings];

  if (issues.length === 0) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className={`w-full max-w-lg rounded-3xl border shadow-2xl p-6 relative ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}>
        <button
          onClick={onClose}
          className={`absolute top-4 right-4 p-1.5 rounded-xl border border-transparent transition-all cursor-pointer ${
            theme === 'dark' ? 'hover:bg-slate-900/50 hover:border-[#1e293b]' : 'hover:bg-slate-100 hover:border-[#e2e8f0]'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center space-x-3 text-amber-500 mb-4">
          <AlertTriangle className="w-6 h-6 shrink-0" />
          <h2 className="text-base font-extrabold tracking-tight">Layout Problems Detected</h2>
        </div>

        <p className={`text-xs leading-relaxed mb-4 ${
          theme === 'dark' ? 'text-slate-400' : 'text-slate-500'
        }`}>
          We detected potential layout issues with your circuit that might make it look messy or fail to load correctly in Logisim Classic 2.7.1.
        </p>

        <div className={`max-h-48 overflow-y-auto border rounded-2xl p-3.5 space-y-2 mb-6 ${
          theme === 'dark' ? 'bg-slate-950/20 border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
        }`}>
          {issues.map((issue, idx) => (
            <div key={idx} className="flex items-start space-x-2 text-xs">
              <span className="text-amber-500 font-extrabold mt-0.5 shrink-0">•</span>
              <span className={theme === 'dark' ? 'text-slate-300' : 'text-slate-700'}>{issue}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:justify-end gap-2.5">
          <button
            onClick={onClose}
            className={`px-4 py-2.5 border rounded-xl text-xs font-bold transition-all cursor-pointer ${
              theme === 'dark'
                ? 'bg-[#111827] hover:bg-[#1e293b] border-[#1e293b] text-[#94a3b8]'
                : 'bg-white hover:bg-slate-50 border-[#e2e8f0] text-slate-700'
            }`}
          >
            Cancel Export
          </button>
          <button
            onClick={onExportAnyway}
            className="px-4 py-2.5 bg-slate-500/10 hover:bg-slate-500/20 text-slate-500 dark:text-slate-400 border border-slate-500/20 rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            Export Anyway
          </button>
          <button
            onClick={onAutoFix}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md shadow-blue-500/10 transition-all cursor-pointer"
          >
            Auto-Fix & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
