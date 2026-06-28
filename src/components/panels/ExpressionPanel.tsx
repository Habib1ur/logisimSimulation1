import React, { useRef } from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { Play, Sparkles, CheckCircle2, XCircle, ArrowLeftRight } from 'lucide-react';

export const ExpressionPanel: React.FC = () => {
  const {
    expression,
    error,
    variables,
    isSimplifiable,
    simplifiedExpression,
    setExpression,
    generateOriginal,
    generateSimplified,
    isLeftPanelMinimized,
    toggleLeftPanel,
  } = useCircuitStore();

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertText = (text: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = textarea.value;

    const nextText = currentText.substring(0, start) + text + currentText.substring(end);
    setExpression(nextText);

    // Reposition cursor after inserted text
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + text.length, start + text.length);
    }, 0);
  };

  const handleClear = () => {
    setExpression('');
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  const handleBackspace = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const currentText = textarea.value;

    if (start === end && start > 0) {
      // Delete character before cursor
      const nextText = currentText.substring(0, start - 1) + currentText.substring(end);
      setExpression(nextText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start - 1, start - 1);
      }, 0);
    } else if (start !== end) {
      // Delete selection
      const nextText = currentText.substring(0, start) + currentText.substring(end);
      setExpression(nextText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start, start);
      }, 0);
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
    { label: '=', value: ' = ' },
  ];

  if (isLeftPanelMinimized) {
    return (
      <div className="w-12 bg-slate-900 border-r border-slate-800 flex flex-col items-center py-4 space-y-4">
        <button
          onClick={toggleLeftPanel}
          className="p-2 bg-slate-800 text-slate-300 hover:text-white rounded-lg transition-colors"
          title="Expand Expression Builder"
        >
          <ArrowLeftRight className="w-4 h-4 rotate-180" />
        </button>
      </div>
    );
  }

  return (
    <div className="w-80 bg-slate-900 border-r border-slate-800 flex flex-col h-full overflow-hidden select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-950/20 border-b border-slate-850">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-indigo-400" />
          <h2 className="text-sm font-bold text-slate-200 uppercase tracking-wider">Expression Builder</h2>
        </div>
        <button
          onClick={toggleLeftPanel}
          className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          title="Minimize Panel"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Container */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        
        {/* Expression Input Area */}
        <div className="space-y-1">
          <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Boolean Expression
          </label>
          <textarea
            ref={textareaRef}
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            placeholder="F = A.B + C"
            className="w-full h-24 px-3 py-2 bg-slate-950/40 border border-slate-850 rounded-xl text-slate-100 font-mono text-sm placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-all resize-none"
          />
        </div>

        {/* Syntax Indicator Card */}
        {expression.trim() && (
          <div>
            {error ? (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-start space-x-2 text-rose-400 text-xs">
                <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="font-medium">{error}</span>
              </div>
            ) : (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center space-x-2 text-emerald-400 text-xs font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Expression syntax is valid!</span>
              </div>
            )}
          </div>
        )}

        {/* Operator Quick Buttons Panel */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Operators</span>
            <div className="flex space-x-1">
              <button
                onClick={handleBackspace}
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded text-[10px] font-semibold transition-colors"
              >
                Del
              </button>
              <button
                onClick={handleClear}
                className="px-2 py-0.5 bg-rose-950/30 hover:bg-rose-900/30 text-rose-400 rounded text-[10px] font-semibold border border-rose-900/20 transition-colors"
              >
                Clear
              </button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {operators.map((op) => (
              <button
                key={op.label}
                onClick={() => insertText(op.value)}
                className="py-1.5 bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-300 rounded-lg text-xs font-medium border border-slate-750/30 transition-all duration-150"
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        {/* Variable Helper Panel */}
        {variables.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Variables</span>
            <div className="flex flex-wrap gap-1">
              {variables.map((v) => (
                <button
                  key={v}
                  onClick={() => insertText(v)}
                  className="px-2 py-1 bg-slate-950/50 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-lg text-xs font-mono font-bold transition-all"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        )}


        {/* Simplification Information and Actions Card */}
        {!error && expression.trim() && (
          <div className="p-4 bg-slate-950/40 border border-slate-850 rounded-2xl space-y-3">
            <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wide">Circuit Generation</h3>
            {isSimplifiable ? (
              <div className="space-y-2">
                <p className="text-[11px] text-amber-400 leading-relaxed">
                  💡 This expression is simplifiable to:
                  <span className="block font-mono font-bold text-xs mt-1 text-slate-200">
                    {simplifiedExpression}
                  </span>
                </p>
                <div className="space-y-2 pt-1">
                  <button
                    onClick={generateOriginal}
                    className="w-full flex items-center justify-center space-x-1.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg hover:shadow-indigo-900/20 transition-all cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Generate Original Circuit</span>
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm(`Generate simplified circuit for: ${simplifiedExpression}?`)) {
                        generateSimplified();
                      }
                    }}
                    className="w-full flex items-center justify-center space-x-1.5 py-2 bg-emerald-600/10 text-emerald-400 hover:bg-emerald-600/20 border border-emerald-500/20 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Simplified Circuit</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  ✅ Expression is in simplest form.
                </p>
                <button
                  onClick={generateOriginal}
                  className="w-full flex items-center justify-center space-x-1.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-lg hover:shadow-indigo-900/20 transition-all cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Generate Circuit</span>
                </button>
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};
