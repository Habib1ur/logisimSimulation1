import React, { useState, useEffect, useRef } from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { evaluateAST } from '../../core/simplifier/simplify';
import { evaluateCircuit } from '../../core/simulation/evaluate';
import { Play, Pause, ChevronRight, Copy, Download, ArrowLeftRight, HelpCircle, Maximize2, Minimize2 } from 'lucide-react';

export const BottomPanel: React.FC = () => {
  const {
    circuit,
    ast,
    variables,
    outputName,
    isBottomPanelMinimized,
    toggleBottomPanel,
    isBottomPanelExpanded,
    toggleBottomPanelExpanded,
    theme,
    bottomPanelHeight,
    setPanelSizes,
    isLayoutLocked,
    isBottomPanelHidden,
    isPlayingAnimation,
    setPlayingAnimation,
    animationSpeed,
    setAnimationSpeed,
  } = useCircuitStore();

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  const [isResizing, setIsResizing] = useState(false);

  const numVars = variables.length;
  const numRows = numVars > 0 ? Math.pow(2, numVars) : 0;

  // Compute truth table rows in the background
  const tableRows: { inputs: Record<string, boolean>; output: boolean }[] = [];
  if (numVars > 0 && numVars <= 6 && ast) {
    for (let i = 0; i < numRows; i++) {
      const rowInputs: Record<string, boolean> = {};
      for (let v = 0; v < numVars; v++) {
        rowInputs[variables[v]] = ((i >> (numVars - 1 - v)) & 1) === 1;
      }
      const outVal = evaluateAST(ast, rowInputs);
      tableRows.push({ inputs: rowInputs, output: outVal });
    }
  }

  // Determine which row matches the current canvas inputs state
  let activeRowIdx = -1;
  if (numVars > 0 && circuit.components.length > 0) {
    let computedIdx = 0;
    variables.forEach((vName) => {
      const comp = circuit.components.find((c) => c.type === 'input' && c.label === vName);
      const val = comp ? comp.value : 0;
      computedIdx = (computedIdx << 1) | val;
    });
    activeRowIdx = computedIdx;
  }

  // Auto-running simulation cycle through rows
  useEffect(() => {
    if (isPlayingAnimation && numRows > 0) {
      let speedMs = 1200;
      if (animationSpeed === 'slow') speedMs = 2400;
      else if (animationSpeed === 'fast') speedMs = 500;

      let nextRow = (activeRowIdx + 1) % numRows;
      intervalRef.current = setInterval(() => {
        // Apply inputs for nextRow
        const nextInputStates: Record<string, number> = {};
        variables.forEach((vName, vIdx) => {
          const comp = circuit.components.find((c) => c.type === 'input' && c.label === vName);
          if (comp) {
            const bitVal = ((nextRow >> (numVars - 1 - vIdx)) & 1);
            nextInputStates[comp.id] = bitVal;
          }
        });
        
        useCircuitStore.setState({
          inputStates: nextInputStates,
          circuit: evaluateCircuit(circuit, nextInputStates),
        });

        nextRow = (nextRow + 1) % numRows;
      }, speedMs);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isPlayingAnimation, animationSpeed, numRows, activeRowIdx, variables, circuit, numVars]);

  // Height resize handler
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isLayoutLocked) return;
    setIsResizing(true);
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newHeight = window.innerHeight - e.clientY;
      // Constraint height between 140px and 75% of screen height
      if (newHeight > 140 && newHeight < window.innerHeight * 0.75) {
        setPanelSizes({ bottomHeight: newHeight });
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

  // Click on a row to set canvas state
  const handleSelectRow = (rowIdx: number) => {
    if (circuit.components.length === 0) return;
    setPlayingAnimation(false); // Stop playback

    const targetInputStates: Record<string, number> = {};
    variables.forEach((vName, vIdx) => {
      const comp = circuit.components.find((c) => c.type === 'input' && c.label === vName);
      if (comp) {
        const bitVal = ((rowIdx >> (numVars - 1 - vIdx)) & 1);
        targetInputStates[comp.id] = bitVal;
      }
    });

    useCircuitStore.setState({
      inputStates: targetInputStates,
      circuit: evaluateCircuit(circuit, targetInputStates),
    });
  };

  const handleCopyTable = () => {
    if (tableRows.length === 0) return;
    let text = 'Row\t' + variables.join('\t') + '\t' + outputName + '\n';
    tableRows.forEach((row, idx) => {
      const inputVals = variables.map((v) => (row.inputs[v] ? '1' : '0')).join('\t');
      text += `${idx}\t${inputVals}\t${row.output ? '1' : '0'}\n`;
    });
    navigator.clipboard.writeText(text);
    alert('Truth table copied to clipboard!');
  };

  const handleExportCsv = () => {
    if (tableRows.length === 0) return;
    let csvContent = 'Row,' + variables.join(',') + ',' + outputName + '\n';
    tableRows.forEach((row, idx) => {
      const inputVals = variables.map((v) => (row.inputs[v] ? '1' : '0')).join(',');
      csvContent += `${idx},${inputVals},${row.output ? '1' : '0'}\n`;
    });
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'truth_table.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (isBottomPanelHidden) {
    return null;
  }

  if (isBottomPanelMinimized) {
    return (
      <div className={`h-11 border-t flex items-center justify-between px-6 select-none transition-colors ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}>
        <span className={`text-xs font-extrabold uppercase tracking-wider ${
          theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
        }`}>Simulation & Truth Table</span>
        <button
          onClick={toggleBottomPanel}
          className={`p-1.5 rounded-xl border transition-all ${
            theme === 'dark'
              ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
              : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
          }`}
          title="Expand Panel"
        >
          <ArrowLeftRight className="w-4 h-4 rotate-90" />
        </button>
      </div>
    );
  }

  const currentHeight = isBottomPanelExpanded ? '450px' : `${bottomPanelHeight}px`;

  return (
    <div
      style={{ height: currentHeight }}
      className={`relative border-t flex flex-col overflow-hidden select-none transition-all duration-150 ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}
    >
      {/* Resize drag handle bar */}
      <div
        onMouseDown={startResize}
        className={`absolute top-0 left-0 right-0 h-1.5 cursor-ns-resize z-50 transition-colors ${
          isResizing
            ? 'bg-blue-500'
            : theme === 'dark'
      ? 'bg-transparent hover:bg-blue-500/40'
              : 'bg-transparent hover:bg-blue-600/20'
        }`}
      />
      {/* Panel Toolbar */}
      <div className={`flex items-center justify-between px-6 py-2.5 border-b shrink-0 transition-colors ${
        theme === 'dark' ? 'bg-[#0b0f19] border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
      }`}>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <span className={`text-xs font-extrabold uppercase tracking-wider ${
              theme === 'dark' ? 'text-slate-200' : 'text-slate-800'
            }`}>Truth Table & Simulation</span>
          </div>
          {numRows > 0 && (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setPlayingAnimation(!isPlayingAnimation)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  isPlayingAnimation
                    ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border-amber-500/20 shadow-sm'
                    : 'bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 border-blue-500/20 shadow-sm'
                }`}
              >
                {isPlayingAnimation ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlayingAnimation ? 'Pause' : 'Auto Cycle'}</span>
              </button>
              <button
                onClick={() => handleSelectRow((activeRowIdx + 1) % numRows)}
                className={`p-1.5 border rounded-xl transition-all shadow-sm cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#111827] hover:bg-[#1e293b] text-slate-300 border-[#1e293b]'
                    : 'bg-white hover:bg-slate-50 text-slate-700 border-[#e2e8f0]'
                }`}
                title="Next Combination"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              
              {/* Animation Speed Selector */}
              <select
                value={animationSpeed}
                onChange={(e) => setAnimationSpeed(e.target.value as any)}
                className={`px-2 py-1.5 rounded-xl border text-xs focus:outline-none cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#0f172a] border-[#1e293b] text-slate-300'
                    : 'bg-white border-[#e2e8f0] text-slate-700'
                }`}
                title="Animation Speed"
              >
                <option value="slow">Slow (2.4s)</option>
                <option value="normal">Normal (1.2s)</option>
                <option value="fast">Fast (0.5s)</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2">
          {numRows > 0 && (
            <>
              <button
                onClick={handleCopyTable}
                className={`p-1.5 border rounded-xl transition-all shadow-sm ${
                  theme === 'dark'
                    ? 'bg-[#111827] hover:bg-[#1e293b] text-slate-400 hover:text-white border-[#1e293b]'
                    : 'bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0f172a] border-[#e2e8f0]'
                }`}
                title="Copy Table to Clipboard"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={handleExportCsv}
                className={`p-1.5 border rounded-xl transition-all shadow-sm ${
                  theme === 'dark'
                    ? 'bg-[#111827] hover:bg-[#1e293b] text-slate-400 hover:text-white border-[#1e293b]'
                    : 'bg-white hover:bg-slate-50 text-slate-600 hover:text-[#0f172a] border-[#e2e8f0]'
                }`}
                title="Export as CSV"
              >
                <Download className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            onClick={toggleBottomPanelExpanded}
            className={`p-1.5 border rounded-xl transition-all shadow-sm mr-1 ${
              theme === 'dark'
                ? 'bg-[#111827] hover:bg-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc] border-[#1e293b]'
                : 'bg-white hover:bg-slate-50 text-[#64748b] hover:text-[#0f172a] border-[#e2e8f0]'
            }`}
            title={isBottomPanelExpanded ? "Restore Height" : "Maximize Height"}
          >
            {isBottomPanelExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={toggleBottomPanel}
            className={`p-1.5 border rounded-xl transition-all shadow-sm ${
              theme === 'dark'
                ? 'bg-[#111827] hover:bg-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc] border-[#1e293b]'
                : 'bg-white hover:bg-slate-50 text-[#64748b] hover:text-[#0f172a] border-[#e2e8f0]'
            }`}
            title="Minimize Panel"
          >
            <ArrowLeftRight className="w-4 h-4 rotate-90" />
          </button>
        </div>
      </div>

      {/* Main body: Split truth table and sweep analyzer */}
      <div className={`flex-1 flex overflow-hidden ${
        theme === 'dark' ? 'bg-[#0f172a]' : 'bg-white'
      }`}>
        {/* Table Content */}
        {numVars === 0 ? (
          <div className={`flex-1 flex flex-col items-center justify-center p-6 ${
            theme === 'dark' ? 'text-slate-500' : 'text-slate-400'
          }`}>
            <HelpCircle className="w-10 h-10 mb-2.5 opacity-50" />
            <span className="text-xs font-semibold">No variables detected. Generate a circuit to view the truth table.</span>
          </div>
        ) : numVars > 5 ? (
          <div className="flex-1 flex items-center justify-center p-6 text-amber-500/80 text-xs font-bold">
            ⚠️ Too many variables ({numVars}). Truth table is limited to 5 variables to prevent performance issues.
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse">
              <thead className={`sticky top-0 z-10 text-center select-none ${
                theme === 'dark' ? 'bg-[#0f172a]' : 'bg-white'
              }`}>
                {/* Category Group Heading */}
                <tr className={`border-b text-[10px] font-extrabold tracking-widest uppercase ${
                  theme === 'dark' ? 'border-[#1e293b]/70 bg-slate-950/20 text-[#94a3b8]' : 'border-[#e2e8f0] bg-slate-50/50 text-[#64748b]'
                }`}>
                  <th className={`px-4 py-2.5 border-r ${theme === 'dark' ? 'border-[#1e293b]/70' : 'border-[#e2e8f0]'}`}>SYS</th>
                  <th colSpan={variables.length} className={`px-4 py-2.5 border-r text-emerald-500 bg-emerald-500/5 ${
                    theme === 'dark' ? 'border-[#1e293b]/70' : 'border-[#e2e8f0]'
                  }`}>
                    INPUT VARIABLES
                  </th>
                  <th className="px-4 py-2.5 text-blue-500 bg-blue-500/5">
                    OUTPUT VALUE
                  </th>
                </tr>
                {/* Subheading Variable Names */}
                <tr className={`border-b ${
                  theme === 'dark' ? 'border-[#1e293b]/70' : 'border-[#e2e8f0]'
                }`}>
                  <th className={`px-4 py-3 text-xs font-bold uppercase tracking-wider text-center border-r ${
                    theme === 'dark' ? 'border-[#1e293b]/70 text-[#94a3b8]' : 'border-[#e2e8f0] text-[#64748b]'
                  }`}>Row</th>
                  {variables.map((v, index) => (
                    <th
                      key={v}
                      className={`px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-center font-mono ${
                        index === variables.length - 1 ? `border-r ${theme === 'dark' ? 'border-[#1e293b]/70' : 'border-[#e2e8f0]'}` : ''
                      } ${theme === 'dark' ? 'text-slate-350' : 'text-slate-600'}`}
                    >
                      {v}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-xs font-extrabold uppercase tracking-wider text-center font-mono text-blue-500">
                    {outputName}
                  </th>
                </tr>
              </thead>
              <tbody className={`divide-y ${
                theme === 'dark' ? 'divide-[#1e293b]/40' : 'divide-[#e2e8f0]/60'
              }`}>
                {tableRows.map((row, rIdx) => {
                  const isActive = rIdx === activeRowIdx;

                  return (
                    <tr
                      key={rIdx}
                      onClick={() => handleSelectRow(rIdx)}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? theme === 'dark'
                            ? 'bg-blue-600/10 text-blue-400 hover:bg-blue-600/15'
                            : 'bg-blue-50 text-blue-600 hover:bg-blue-100/70'
                          : theme === 'dark'
                            ? 'text-[#94a3b8] hover:bg-[#1e293b]/20'
                            : 'text-[#64748b] hover:bg-slate-50'
                      }`}
                    >
                      <td className={`px-4 py-2.5 font-mono text-xs text-center opacity-70 border-r ${
                        theme === 'dark' ? 'border-[#1e293b]/50' : 'border-[#e2e8f0]/50'
                      }`}>{rIdx}</td>
                      {variables.map((v, idx) => (
                        <td
                          key={v}
                          className={`px-4 py-2.5 text-center font-mono text-sm font-bold ${
                            idx === variables.length - 1 ? `border-r ${theme === 'dark' ? 'border-[#1e293b]/50' : 'border-[#e2e8f0]/50'}` : ''
                          } ${
                            row.inputs[v] ? 'text-emerald-500' : 'text-red-500'
                          }`}
                        >
                          {row.inputs[v] ? '1' : '0'}
                        </td>
                      ))}
                      <td
                        className={`px-4 py-2.5 text-center font-mono text-sm font-extrabold ${
                          row.output ? 'text-emerald-500' : 'text-red-500'
                        }`}
                      >
                        {row.output ? '1' : '0'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
