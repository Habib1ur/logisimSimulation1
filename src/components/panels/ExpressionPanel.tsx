import React, { useState, useEffect } from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { Play, Sparkles, ArrowLeftRight, Trash2 } from 'lucide-react';
import { tokenize } from '../../core/parser/tokenizer';
import { parse } from '../../core/parser/parser';
import { getASTVariables, simplifyAST } from '../../core/simplifier/simplify';

export const ExpressionPanel: React.FC = () => {
  const {
    expressions,
    addExpressionRow,
    removeExpressionRow,
    updateExpressionRow,
    shareInputPins,
    setShareInputPins,
    multiCircuitArrangement,
    setMultiCircuitArrangement,
    generateOriginal,
    isLeftPanelMinimized,
    toggleLeftPanel,
    theme,
    leftPanelWidth,
    setPanelSizes,
    isLayoutLocked,
    isLeftPanelHidden,
  } = useCircuitStore();

  const [isResizing, setIsResizing] = useState(false);
  const [activeRowId, setActiveRowId] = useState<string>('1');

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isLayoutLocked) return;
    setIsResizing(true);
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = e.clientX;
      if (newWidth > 180 && newWidth < 600) {
        setPanelSizes({ leftWidth: newWidth });
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing, isLayoutLocked, setPanelSizes]);

  // Set initial active row
  useEffect(() => {
    if (expressions.length > 0 && !expressions.some(e => e.id === activeRowId)) {
      setActiveRowId(expressions[0].id);
    }
  }, [expressions, activeRowId]);

  const insertText = (text: string) => {
    const activeRow = expressions.find(e => e.id === activeRowId) || expressions[0];
    if (!activeRow) return;
    const currentText = activeRow.text;
    updateExpressionRow(activeRow.id, currentText + text);
  };

  const handleClear = () => {
    const activeRow = expressions.find(e => e.id === activeRowId) || expressions[0];
    if (activeRow) {
      updateExpressionRow(activeRow.id, '');
    }
  };

  const operators = [
    { label: 'AND', value: ' AND ' },
    { label: 'OR', value: ' OR ' },
    { label: 'NOT', value: ' NOT ' },
    { label: 'NAND', value: ' NAND ' },
    { label: 'NOR', value: ' NOR ' },
    { label: 'XOR', value: ' XOR ' },
    { label: 'XNOR', value: ' XNOR ' },
    { label: '.', value: '.' },
    { label: '+', value: '+' },
    { label: "' (NOT)", value: "'" },
    { label: '(', value: '(' },
    { label: ')', value: ')' },
  ];

  if (isLeftPanelHidden) {
    return null;
  }

  if (isLeftPanelMinimized) {
    return (
      <div className={`w-12 border-r flex flex-col items-center py-4 space-y-4 transition-colors ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}>
        <button
          onClick={toggleLeftPanel}
          className={`p-2 rounded-xl transition-all border ${
            theme === 'dark'
              ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
              : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
          }`}
          title="Expand Expression Builder"
        >
          <ArrowLeftRight className="w-4 h-4 rotate-180" />
        </button>
      </div>
    );
  }

  // Parse active row simplification info
  const activeRow = expressions.find(e => e.id === activeRowId) || expressions[0];
  let simplificationResult: { expr: string; error: string | null; isSimplifiable: boolean; simplifiedText: string } = {
    expr: activeRow ? activeRow.text : '',
    error: null,
    isSimplifiable: false,
    simplifiedText: '',
  };

  if (activeRow && activeRow.text.trim()) {
    try {
      const tokens = tokenize(activeRow.text);
      const { ast } = parse(tokens);
      const vars = getASTVariables(ast);
      if (vars.length > 0 && vars.length <= 5) {
        const { simplifiedExpression } = simplifyAST(ast);
        const cleanOriginal = activeRow.text.replace(/\s+/g, '');
        const cleanSimpl = simplifiedExpression.replace(/\s+/g, '');
        if (cleanSimpl !== cleanOriginal && simplifiedExpression.length < activeRow.text.length) {
          simplificationResult.isSimplifiable = true;
          simplificationResult.simplifiedText = simplifiedExpression;
        }
      }
    } catch (err: any) {
      simplificationResult.error = err.message;
    }
  }

  const hasErrors = expressions.some(e => e.text.trim() && e.error);
  const hasExpressions = expressions.some(e => e.text.trim());

  return (
    <div
      style={{ width: `${leftPanelWidth}px` }}
      className={`relative border-r flex flex-col h-full overflow-hidden select-none transition-colors ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}
    >
      {/* Header */}
      <div className={`flex items-center justify-between px-5 py-4 border-b ${
        theme === 'dark' ? 'border-[#1e293b] bg-slate-950/10' : 'border-[#e2e8f0] bg-slate-50/50'
      }`}>
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-extrabold tracking-tight">Expression Builder</h2>
        </div>
        <button
          onClick={toggleLeftPanel}
          className={`p-1.5 rounded-xl border transition-all ${
            theme === 'dark'
              ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
              : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
          }`}
          title="Minimize Panel"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Container */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        
        {/* Expressions List */}
        <div className="space-y-2">
          <label className={`block text-[10px] font-bold uppercase tracking-wider ${
            theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
          }`}>
            Boolean Expressions List
          </label>
          <div className="space-y-3">
            {expressions.map((expr, index) => {
              const isActive = expr.id === activeRowId;
              return (
                <div key={expr.id} className="space-y-1">
                  <div className="flex items-center space-x-2 w-full">
                    {/* Render external F = variable output labels */}
                    <span className="text-xs font-mono font-extrabold text-blue-500 shrink-0 select-none">
                      F{index + 1} =
                    </span>
                    <input
                      type="text"
                      value={expr.text}
                      onChange={(e) => updateExpressionRow(expr.id, e.target.value)}
                      onFocus={() => setActiveRowId(expr.id)}
                      placeholder="A.B + C"
                      className={`flex-1 px-3 py-2 rounded-xl font-mono text-xs placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all border ${
                        isActive
                          ? 'border-blue-500 bg-blue-500/5 text-blue-500'
                          : theme === 'dark'
                            ? 'bg-[#020617] border-[#1e293b] text-[#f8fafc]'
                            : 'bg-slate-50 border-[#e2e8f0] text-[#0f172a]'
                      }`}
                    />
                    {expressions.length > 1 && (
                      <button
                        onClick={() => removeExpressionRow(expr.id)}
                        className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl transition-all cursor-pointer"
                        title="Remove Expression"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {expr.text.trim() && expr.error && (
                    <div className="text-[10px] text-rose-500 dark:text-rose-400 font-semibold px-10 leading-tight">
                      ⚠️ {expr.error}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <button
            onClick={addExpressionRow}
            className={`w-full py-2 mt-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center space-x-1.5 cursor-pointer ${
              theme === 'dark'
                ? 'bg-[#111827] hover:bg-[#1e293b] border-[#1e293b] text-slate-200'
                : 'bg-white hover:bg-slate-50 border-[#e2e8f0] text-[#0f172a]'
            }`}
          >
            <span>+ Add Expression</span>
          </button>
        </div>

        {/* Operator Quick Buttons Panel */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${
              theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
            }`}>Operators</span>
            <button
              onClick={handleClear}
              className="px-2.5 py-1 bg-red-600/10 hover:bg-red-600/20 border border-red-500/20 text-red-500 dark:text-red-400 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
            >
              Clear Row
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {operators.map((op) => (
              <button
                key={op.label}
                onClick={() => insertText(op.value)}
                className={`py-2 rounded-xl text-xs font-semibold border transition-all duration-150 cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#111827] hover:bg-blue-600 border-[#1e293b] text-slate-200 hover:text-white'
                    : 'bg-white hover:bg-blue-600 border-[#e2e8f0] text-[#0f172a] hover:text-white'
                }`}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        {/* Restored AST Simplifier Card */}
        {simplificationResult.isSimplifiable && (
          <div className="p-4 rounded-2xl border bg-emerald-500/5 dark:bg-emerald-500/5 border-emerald-500/20 space-y-2.5">
            <div className="flex items-center space-x-1.5 text-emerald-500 font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Simplify Active Row</span>
            </div>
            <div className="text-[11px] leading-relaxed opacity-95 text-slate-400">
              This expression can be simplified to:
              <div className="font-mono font-bold text-emerald-500 dark:text-emerald-400 bg-slate-950/20 px-2.5 py-1.5 rounded-xl border border-emerald-500/10 mt-1.5 text-xs">
                {simplificationResult.simplifiedText}
              </div>
            </div>
            <button
              onClick={() => {
                if (activeRow) {
                  updateExpressionRow(activeRow.id, simplificationResult.simplifiedText);
                }
              }}
              className="w-full text-center py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
            >
              Apply Simplification
            </button>
          </div>
        )}

        {/* Multi-Circuit Settings Card */}
        {expressions.length > 1 && (
          <div className={`p-4 rounded-2xl border space-y-3.5 ${
            theme === 'dark' ? 'bg-[#020617] border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
          }`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-500">Multi-Circuit Settings</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Shared Input Pins</span>
                <input
                  type="checkbox"
                  checked={shareInputPins}
                  onChange={(e) => setShareInputPins(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Arrangement</span>
                <select
                  value={multiCircuitArrangement}
                  onChange={(e) => setMultiCircuitArrangement(e.target.value as any)}
                  className={`px-2 py-1 rounded-lg border text-xs focus:outline-none ${
                    theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                  }`}
                >
                  <option value="vertical">Vertical Stack</option>
                  <option value="horizontal">Horizontal Row</option>
                  <option value="grid">Grid Layout (2x2)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Generate Button Card */}
        {hasExpressions && (
          <div className={`p-4 rounded-2xl border space-y-3.5 ${
            theme === 'dark' ? 'bg-[#020617] border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
          }`}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-500">Circuit Generator</h3>
            <div className="space-y-2">
              <button
                onClick={generateOriginal}
                disabled={hasErrors}
                className="w-full flex items-center justify-center space-x-1.5 py-2.5 bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-md transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Generate Circuits</span>
              </button>
              {hasErrors && (
                <div className="text-[10px] text-center text-rose-500 dark:text-rose-400 font-semibold leading-relaxed">
                  ⚠️ Resolve syntax errors before compiling.
                </div>
              )}
            </div>
          </div>
        )}

      </div>

      {/* Drag resize handle */}
      {!isLayoutLocked && !isLeftPanelMinimized && (
        <div
          onMouseDown={startResize}
          className={`absolute top-0 right-0 w-1.5 h-full cursor-col-resize z-50 transition-colors ${
            isResizing
              ? 'bg-blue-500'
              : theme === 'dark'
                ? 'bg-transparent hover:bg-blue-500/40'
                : 'bg-transparent hover:bg-blue-600/20'
          }`}
        />
      )}
    </div>
  );
};
