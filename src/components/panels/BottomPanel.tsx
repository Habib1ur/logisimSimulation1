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
  } = useCircuitStore();

  const [isPlaying, setIsPlaying] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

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
    if (isPlaying && numRows > 0) {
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
        
        // Update store inputStates
        useCircuitStore.setState({
          inputStates: nextInputStates,
          circuit: evaluateCircuit(circuit, nextInputStates),
        });

        nextRow = (nextRow + 1) % numRows;
      }, 1000); // Step every 1 second
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isPlaying, numRows, activeRowIdx, circuit, variables, numVars]);

  // Click on a row to set canvas state
  const handleSelectRow = (rowIdx: number) => {
    if (circuit.components.length === 0) return;
    setIsPlaying(false); // Stop playback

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
    
    // Build text
    const headers = [...variables, outputName].join('\t');
    const rows = tableRows.map((r) => {
      const vals = variables.map((v) => (r.inputs[v] ? '1' : '0'));
      vals.push(r.output ? '1' : '0');
      return vals.join('\t');
    });
    const text = [headers, ...rows].join('\n');
    
    navigator.clipboard.writeText(text);
    alert('Truth table copied to clipboard!');
  };

  const handleExportCsv = () => {
    if (tableRows.length === 0) return;
    
    const headers = [...variables, outputName].join(',');
    const rows = tableRows.map((r) => {
      const vals = variables.map((v) => (r.inputs[v] ? '1' : '0'));
      vals.push(r.output ? '1' : '0');
      return vals.join(',');
    });
    const csvContent = [headers, ...rows].join('\n');
    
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

  if (isBottomPanelMinimized) {
    return (
      <div className="h-10 bg-slate-900 border-t border-slate-800 flex items-center justify-between px-4 select-none">
        <span className="text-xs font-bold text-slate-400">Simulation & Truth Table</span>
        <button
          onClick={toggleBottomPanel}
          className="p-1 bg-slate-800 text-slate-300 hover:text-white rounded transition-colors"
          title="Expand Panel"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 rotate-90" />
        </button>
      </div>
    );
  }

  const heightClass = isBottomPanelExpanded ? 'h-[65vh]' : 'h-80';

  return (
    <div className={`${heightClass} bg-slate-900 border-t border-slate-800 flex flex-col overflow-hidden select-none transition-all duration-300`}>
      {/* Panel Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-950/20 border-b border-slate-850 shrink-0">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">Truth Table & Simulation</span>
          </div>
          {numRows > 0 && (
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`p-1.5 rounded-lg border text-xs font-semibold flex items-center space-x-1 transition-all ${
                  isPlaying
                    ? 'bg-amber-600/10 hover:bg-amber-650/10 text-amber-400 border-amber-500/20'
                    : 'bg-indigo-600/10 hover:bg-indigo-650/10 text-indigo-400 border-indigo-500/20'
                }`}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause Cycle' : 'Auto Cycle Inputs'}</span>
              </button>
              <button
                onClick={() => handleSelectRow((activeRowIdx + 1) % numRows)}
                className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-300 border border-slate-700 rounded-lg text-xs font-semibold transition-colors"
                title="Next Combination"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2">
          {numRows > 0 && (
            <>
              <button
                onClick={handleCopyTable}
                className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white rounded-lg transition-colors"
                title="Copy Table to Clipboard"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={handleExportCsv}
                className="p-1.5 bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-white rounded-lg transition-colors"
                title="Export as CSV"
              >
                <Download className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            onClick={toggleBottomPanelExpanded}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors mr-1"
            title={isBottomPanelExpanded ? "Restore Height" : "Maximize Height"}
          >
            {isBottomPanelExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            onClick={toggleBottomPanel}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            title="Minimize Panel"
          >
            <ArrowLeftRight className="w-4 h-4 rotate-90" />
          </button>
        </div>
      </div>

      {/* Main body: Split truth table and sweep analyzer */}
      <div className="flex-1 flex overflow-hidden">
        {/* Table Content */}
        {numVars === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-4 text-slate-500">
            <HelpCircle className="w-8 h-8 mb-1.5 opacity-50" />
            <span className="text-xs">No variables detected. Generate a circuit to view the truth table.</span>
          </div>
        ) : numVars > 5 ? (
          <div className="flex-1 flex items-center justify-center p-4 text-amber-500/80 text-xs">
            ⚠️ Too many variables ({numVars}). Truth table is limited to 5 variables to prevent performance issues.
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse font-sans">
              <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 z-10 text-center select-none">
                {/* Category Group Heading */}
                <tr className="border-b border-slate-800/80 bg-slate-950/40 text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                  <th className="px-4 py-2 border-r border-slate-800/60">SYS</th>
                  <th colSpan={variables.length} className="px-4 py-2 border-r border-slate-800/60 text-emerald-400/90 bg-emerald-500/5">
                    INPUT VARIABLES
                  </th>
                  <th className="px-4 py-2 text-indigo-400/90 bg-indigo-500/5">
                    OUTPUT VALUE
                  </th>
                </tr>
                {/* Subheading Variable Names */}
                <tr>
                  <th className="px-4 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider text-center border-r border-slate-800/60">Row</th>
                  {variables.map((v, index) => (
                    <th
                      key={v}
                      className={`px-4 py-3 text-xs font-bold text-slate-350 uppercase tracking-wider text-center font-mono ${
                        index === variables.length - 1 ? 'border-r border-slate-800/60' : ''
                      }`}
                    >
                      {v}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-xs font-bold text-indigo-400 uppercase tracking-wider text-center font-mono">
                    {outputName}
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, rIdx) => {
                  const isActive = rIdx === activeRowIdx;

                  return (
                    <tr
                      key={rIdx}
                      onClick={() => handleSelectRow(rIdx)}
                      className={`cursor-pointer border-b border-slate-850/50 hover:bg-slate-800/40 transition-colors ${
                        isActive ? 'bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/15' : 'text-slate-400'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-center opacity-50 border-r border-slate-850/50">{rIdx}</td>
                      {variables.map((v, idx) => (
                        <td
                          key={v}
                          className={`px-4 py-2.5 text-center font-mono text-sm font-bold ${
                            idx === variables.length - 1 ? 'border-r border-slate-850/50' : ''
                          } ${
                            row.inputs[v] ? 'text-emerald-500' : 'text-rose-500'
                          }`}
                        >
                          {row.inputs[v] ? '1' : '0'}
                        </td>
                      ))}
                      <td
                        className={`px-4 py-2.5 text-center font-mono text-sm font-extrabold ${
                          row.output ? 'text-emerald-500' : 'text-rose-500'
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
