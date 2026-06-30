import React, { useState, useRef, useEffect } from 'react';
import { useCircuitStore } from '../../store/useCircuitStore';
import { evaluateCircuit } from '../../core/simulation/evaluate';
import {
  Settings,
  Download,
  Trash2,
  FolderOpen,
  ArrowLeftRight,
  Upload,
  RefreshCw,
  Play,
  Pause,
  ChevronRight,
  Compass,
} from 'lucide-react';

export const SettingsPanel: React.FC = () => {
  const {
    circuit,
    savedProjects,
    activeProjectName,
    saveActiveProject,
    loadProject,
    deleteProject,
    importProjectJson,
    exportProjectJson,
    reLayout,
    clearCircuit,
    isRightPanelMinimized,
    toggleRightPanel,
    showGrid,
    toggleGrid,
    showLabels,
    toggleLabels,
    gridSnap,
    toggleGridSnap,
    showExpressionLabels,
    toggleExpressionLabels,
    canvasFontSize,
    setCanvasFontSize,
    theme,
    rightPanelWidth,
    setPanelSizes,
    isLayoutLocked,
    isRightPanelHidden,
    circuitFlow,
    setCircuitFlow,
    gateFacing,
    setGateFacing,
    layoutStyle,
    setLayoutStyle,

    // Freeform selection
    selectedComponentIds,
    setSelectedComponentIds,
    updateComponentFacing,
    updateComponentLabel,
    removeComponent,

    // Autoplay simulation
    isPlayingAnimation,
    setPlayingAnimation,
    animationSpeed,
    setAnimationSpeed,
  } = useCircuitStore();

  const [isResizing, setIsResizing] = useState(false);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    if (isLayoutLocked) return;
    setIsResizing(true);
  };

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth > 180 && newWidth < 600) {
        setPanelSizes({ rightWidth: newWidth });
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

  const [projectName, setProjectName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProject = () => {
    if (projectName.trim()) {
      saveActiveProject(projectName.trim());
      setProjectName('');
    }
  };



  const handleExportJson = () => {
    const jsonStr = exportProjectJson();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${activeProjectName || 'circuitcraft_project'}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        importProjectJson(text);
      } catch (err: any) {
        alert(err.message || 'Failed to import project');
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // Reset input
    }
  };

  if (isRightPanelHidden) {
    return null;
  }

  if (isRightPanelMinimized) {
    return (
      <div className={`w-12 border-l flex flex-col items-center py-4 space-y-4 transition-colors ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}>
        <button
          onClick={toggleRightPanel}
          className={`p-2 rounded-xl transition-all border ${
            theme === 'dark'
              ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
              : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
          }`}
          title="Expand Settings Panel"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const dividerClass = theme === 'dark' ? 'border-[#1e293b]' : 'border-[#e2e8f0]';

  // Find selected component properties if exactly 1 is selected
  const singleSelectedComp = selectedComponentIds.length === 1
    ? circuit.components.find((c) => c.id === selectedComponentIds[0])
    : null;

  // Calculate total combinations for autoplay stepping
  const inputsCount = circuit.components.filter(c => c.type === 'input').length;
  const numRows = inputsCount > 0 ? Math.pow(2, inputsCount) : 0;
  
  let activeRowIdx = 0;
  const inputsList = circuit.components.filter(c => c.type === 'input');
  inputsList.forEach((comp, vIdx) => {
    if (comp.value === 1) {
      activeRowIdx |= (1 << (inputsList.length - 1 - vIdx));
    }
  });

  const handleSelectRow = (rowIdx: number) => {
    if (circuit.components.length === 0) return;
    setPlayingAnimation(false);
    
    const targetInputStates: Record<string, number> = {};
    inputsList.forEach((comp, vIdx) => {
      const bitVal = ((rowIdx >> (inputsList.length - 1 - vIdx)) & 1);
      targetInputStates[comp.id] = bitVal;
    });

    useCircuitStore.setState({
      inputStates: targetInputStates,
      circuit: evaluateCircuit(circuit, targetInputStates),
    });
  };

  return (
    <div
      style={{ width: `${rightPanelWidth}px` }}
      className={`relative border-l flex flex-col h-full overflow-hidden select-none transition-colors ${
        theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
      }`}
    >
      {/* Header */}
      <div className={`flex items-center justify-between px-5 py-4 border-b ${
        theme === 'dark' ? 'border-[#1e293b] bg-slate-950/10' : 'border-[#e2e8f0] bg-slate-50/50'
      }`}>
        <div className="flex items-center space-x-2">
          <Settings className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-extrabold tracking-tight">Circuit Tools</h2>
        </div>
        <button
          onClick={toggleRightPanel}
          className={`p-1.5 rounded-xl border transition-all ${
            theme === 'dark'
              ? 'bg-[#111827] border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
              : 'bg-white border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
          }`}
          title="Minimize Panel"
        >
          <ArrowLeftRight className="w-4 h-4 rotate-180" />
        </button>
      </div>

      {/* Scrollable Container */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        
        {/* Selected Component Properties (Drawn at the very top!) */}
        {selectedComponentIds.length > 0 && (
          <div className={`p-4 rounded-2xl border space-y-4 shadow-sm bg-blue-500/5 border-blue-500/20`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500">Component Properties</span>
              <span className="text-[10px] font-mono opacity-50">
                {selectedComponentIds.length === 1 ? 'Single Select' : `${selectedComponentIds.length} Selected`}
              </span>
            </div>

            {singleSelectedComp ? (
              <div className="space-y-3.5 text-xs">
                {/* 1. Label Input */}
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400">LABEL</label>
                  <input
                    type="text"
                    value={singleSelectedComp.label}
                    onChange={(e) => updateComponentLabel(singleSelectedComp.id, e.target.value)}
                    placeholder="e.g. IN_A"
                    className={`w-full px-2.5 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                      theme === 'dark' ? 'bg-[#020617] border-[#1e293b] text-white' : 'bg-slate-50 border-[#e2e8f0] text-slate-800'
                    }`}
                  />
                </div>

                {/* 2. Type & ID */}
                <div className="flex justify-between items-center text-[10px]">
                  <span className="font-bold text-slate-400">TYPE</span>
                  <span className="font-mono bg-slate-500/10 px-2 py-0.5 rounded text-blue-500 font-extrabold uppercase">
                    {singleSelectedComp.type}
                  </span>
                </div>

                {/* 3. Rotation facing selection */}
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[10px] text-slate-400">FACING</span>
                  <select
                    value={singleSelectedComp.facing || 'east'}
                    onChange={(e) => updateComponentFacing(singleSelectedComp.id, e.target.value as any)}
                    className={`px-2 py-1 rounded-lg border text-xs focus:outline-none cursor-pointer ${
                      theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                    }`}
                  >
                    <option value="east">East (Right)</option>
                    <option value="west">West (Left)</option>
                    <option value="south">South (Down)</option>
                    <option value="north">North (Up)</option>
                  </select>
                </div>

                <button
                  onClick={() => {
                    removeComponent(singleSelectedComp.id);
                    setSelectedComponentIds([]);
                  }}
                  className="w-full py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Component</span>
                </button>
              </div>
            ) : (
              // Multi-component facing properties card
              <div className="space-y-3.5 text-xs">
                <div className="flex justify-between items-center">
                  <span className="font-bold text-[10px] text-slate-400">ROTATE ALL</span>
                  <select
                    onChange={(e) => {
                      selectedComponentIds.forEach((id) => updateComponentFacing(id, e.target.value as any));
                    }}
                    defaultValue=""
                    className={`px-2 py-1 rounded-lg border text-xs focus:outline-none cursor-pointer ${
                      theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                    }`}
                  >
                    <option value="" disabled>Select Orientation</option>
                    <option value="east">East (Right)</option>
                    <option value="west">West (Left)</option>
                    <option value="south">South (Down)</option>
                    <option value="north">North (Up)</option>
                  </select>
                </div>
                <button
                  onClick={() => {
                    selectedComponentIds.forEach((id) => removeComponent(id));
                    setSelectedComponentIds([]);
                  }}
                  className="w-full py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Selected ({selectedComponentIds.length})</span>
                </button>
              </div>
            )}
            <hr className={dividerClass} />
          </div>
        )}

        {/* Auto Cycle Inputs Panel (Rendered directly in SettingsPanel!) */}
        <div className={`p-4 rounded-2xl border space-y-3.5 ${
          theme === 'dark' ? 'bg-[#020617] border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
        }`}>
          <div className="flex items-center space-x-1.5 text-blue-500 font-bold text-xs uppercase tracking-wider">
            <Compass className="w-4 h-4" />
            <span>Simulation Cycle</span>
          </div>
          
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-400">AUTOPLAY CYCLES</span>
              <button
                onClick={() => setPlayingAnimation(!isPlayingAnimation)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer ${
                  isPlayingAnimation
                    ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-500 border-amber-500/20'
                    : 'bg-blue-600/10 hover:bg-blue-600/20 text-blue-500 border-blue-500/20'
                }`}
              >
                {isPlayingAnimation ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                <span>{isPlayingAnimation ? 'Pause' : 'Auto Cycle'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-400">CYCLE SPEED</span>
              <select
                value={animationSpeed}
                onChange={(e) => setAnimationSpeed(e.target.value as any)}
                className={`px-2 py-1.5 rounded-xl border text-xs focus:outline-none cursor-pointer ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}
              >
                <option value="slow">Slow (2.4s)</option>
                <option value="normal">Normal (1.2s)</option>
                <option value="fast">Fast (0.5s)</option>
              </select>
            </div>

            {numRows > 0 && (
              <button
                onClick={() => handleSelectRow((activeRowIdx + 1) % numRows)}
                className={`w-full flex items-center justify-center space-x-1.5 py-2 rounded-xl border transition-all text-xs font-semibold cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#111827] hover:bg-[#1e293b] border-[#1e293b] text-slate-200'
                    : 'bg-white hover:bg-slate-50 border-[#e2e8f0] text-slate-800'
                }`}
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>Next Inputs Combination</span>
              </button>
            )}
          </div>
        </div>

        {/* Workspace Actions */}
        <div className="space-y-2.5">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${
            theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
          }`}>Workspace Actions</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={reLayout}
              disabled={circuit.components.length === 0}
              className={`flex items-center justify-center space-x-1.5 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#111827] hover:bg-[#1e293b] border-[#1e293b] text-slate-200 disabled:opacity-40'
                  : 'bg-white hover:bg-slate-50 border-[#e2e8f0] text-[#0f172a] disabled:opacity-40'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Re-layout</span>
            </button>
            <button
              onClick={clearCircuit}
              disabled={circuit.components.length === 0}
              className="flex items-center justify-center space-x-1.5 py-2.5 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-red-500 dark:text-red-400 border border-red-500/20 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Canvas</span>
            </button>
          </div>
        </div>

        <hr className={dividerClass} />

        {/* Direction & Orientation Settings */}
        <div className="space-y-3">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${
            theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
          }`}>Circuit Directions</span>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Layout Style</span>
              <select
                value={layoutStyle}
                onChange={(e) => {
                  setLayoutStyle(e.target.value as any);
                  setTimeout(() => reLayout(), 0);
                }}
                className={`px-2 py-1.5 rounded-xl border text-xs focus:outline-none cursor-pointer ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}
              >
                <option value="bus">Top Inputs (Bus)</option>
                <option value="tree">Left Inputs (Tree)</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Circuit Flow</span>
              <select
                value={circuitFlow}
                onChange={(e) => {
                  setCircuitFlow(e.target.value as any);
                  setTimeout(() => reLayout(), 0);
                }}
                className={`px-2 py-1.5 rounded-xl border text-xs focus:outline-none cursor-pointer ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}
              >
                <option value="LR">Left to Right</option>
                <option value="RL">Right to Left</option>
                <option value="TB">Top to Bottom</option>
                <option value="BT">Bottom to Top</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">Gate Facing</span>
              <select
                value={gateFacing}
                onChange={(e) => {
                  setGateFacing(e.target.value as any);
                  setTimeout(() => reLayout(), 0);
                }}
                className={`px-2 py-1.5 rounded-xl border text-xs focus:outline-none cursor-pointer ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}
              >
                <option value="east">East (Default)</option>
                <option value="west">West</option>
                <option value="south">South</option>
                <option value="north">North</option>
              </select>
            </div>
          </div>
        </div>

        <hr className={dividerClass} />

        {/* View Settings */}
        <div className="space-y-3">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${
            theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
          }`}>View Settings</span>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label htmlFor="toggleGridCheckbox" className="text-xs font-semibold">Show Grid</label>
              <input
                type="checkbox"
                id="toggleGridCheckbox"
                checked={showGrid}
                onChange={toggleGrid}
                className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex items-center justify-between">
              <label htmlFor="toggleSnapCheckbox" className="text-xs font-semibold">Snap to Grid</label>
              <input
                type="checkbox"
                id="toggleSnapCheckbox"
                checked={gridSnap}
                onChange={toggleGridSnap}
                className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex items-center justify-between">
              <label htmlFor="toggleLabelsCheckbox" className="text-xs font-semibold">Show Pin Labels</label>
              <input
                type="checkbox"
                id="toggleLabelsCheckbox"
                checked={showLabels}
                onChange={toggleLabels}
                className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex items-center justify-between">
              <label htmlFor="toggleExpressionLabelsCheckbox" className="text-xs font-semibold">Show Expression Labels</label>
              <input
                type="checkbox"
                id="toggleExpressionLabelsCheckbox"
                checked={showExpressionLabels}
                onChange={toggleExpressionLabels}
                className="w-4 h-4 rounded text-blue-600 bg-slate-900 border-slate-700 focus:ring-blue-500/20"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Canvas Text Size</span>
              <select
                value={canvasFontSize}
                onChange={(e) => setCanvasFontSize(parseInt(e.target.value))}
                className={`px-2 py-1.5 rounded-xl border text-xs focus:outline-none cursor-pointer ${
                  theme === 'dark' ? 'bg-[#0f172a] border-[#1e293b]' : 'bg-white border-[#e2e8f0]'
                }`}
              >
                <option value="9">9px</option>
                <option value="11">11px</option>
                <option value="13">13px</option>
                <option value="15">15px</option>
              </select>
            </div>
          </div>
        </div>

        <hr className={dividerClass} />

        {/* Project Saver */}
        <div className="space-y-3">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${
            theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
          }`}>Save Project</span>
          <div className="space-y-2.5">
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Project name..."
                className={`flex-1 px-3 py-1.5 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
                  theme === 'dark' ? 'bg-[#020617] border border-[#1e293b]' : 'bg-slate-50 border border-[#e2e8f0]'
                }`}
              />
              <button
                onClick={handleSaveProject}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
              >
                Save
              </button>
            </div>

            {Object.keys(savedProjects).length > 0 && (
              <div className={`p-3 rounded-2xl border space-y-2 max-h-48 overflow-y-auto ${
                theme === 'dark' ? 'bg-[#020617] border-[#1e293b]' : 'bg-slate-50 border-[#e2e8f0]'
              }`}>
                {Object.keys(savedProjects).map((name) => (
                  <div
                    key={name}
                    className={`flex items-center justify-between p-2 rounded-xl text-xs border ${
                      activeProjectName === name
                        ? theme === 'dark'
                          ? 'bg-blue-600/10 border-blue-500/30 text-blue-400 font-bold'
                          : 'bg-blue-50 border-blue-200 text-blue-600 font-bold'
                        : theme === 'dark'
                          ? 'bg-[#020617] border-[#1e293b] text-slate-300 hover:text-white'
                          : 'bg-slate-50 border-[#e2e8f0] text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span className="truncate max-w-[140px]">{name}</span>
                    <div className="flex items-center space-x-1.5">
                      <button
                        onClick={() => loadProject(name)}
                        className={`p-1 rounded transition-colors cursor-pointer ${
                          theme === 'dark' ? 'hover:bg-[#1e293b] text-slate-400 hover:text-white' : 'hover:bg-slate-200 text-slate-500 hover:text-slate-900'
                        }`}
                        title="Load Project"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deleteProject(name)}
                        className="p-1 hover:bg-red-500/10 rounded transition-colors text-slate-400 hover:text-red-500 cursor-pointer"
                        title="Delete Project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <hr className={dividerClass} />

        {/* JSON Import/Export */}
        <div className="space-y-2.5">
          <span className={`text-[10px] font-bold uppercase tracking-wider ${
            theme === 'dark' ? 'text-[#94a3b8]' : 'text-[#64748b]'
          }`}>Import / Export JSON</span>
          <div className="flex flex-col space-y-2">
            <button
              onClick={handleExportJson}
              disabled={circuit.components.length === 0}
              className={`w-full flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#111827] hover:bg-[#1e293b] border-[#1e293b] text-slate-200 disabled:opacity-40'
                  : 'bg-white hover:bg-slate-50 border-[#e2e8f0] text-[#0f172a] disabled:opacity-40'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Project File</span>
            </button>
            
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportJson}
              accept=".json"
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className={`w-full flex items-center justify-center space-x-2 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-950/20 hover:bg-slate-950/50 border-[#1e293b] text-[#94a3b8] hover:text-[#f8fafc]'
                  : 'bg-slate-50 hover:bg-slate-100 border-[#e2e8f0] text-[#64748b] hover:text-[#0f172a]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Project File</span>
            </button>
          </div>
        </div>

      </div>

      {/* Drag resize handle */}
      {!isLayoutLocked && !isRightPanelMinimized && (
        <div
          onMouseDown={startResize}
          className={`absolute top-0 left-0 w-1.5 h-full cursor-col-resize z-50 transition-colors ${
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
