import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { generateSmoothPath, distance } from './utils/geometry';
import { Point, PathLayer, AppConfig } from './types';
import { IconPen, IconRotateCcw, IconRotateCw, IconTrash, IconDownload, IconSettings, IconPlay, IconSmooth, IconSharp } from './components/Icons';
import ExportModal from './components/ExportModal';

const App: React.FC = () => {
  // --- State ---
  const [paths, setPaths] = useState<PathLayer[]>([]);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showExport, setShowExport] = useState(false);
  
  // Undo/Redo Stacks
  const [history, setHistory] = useState<PathLayer[][]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [config, setConfig] = useState<AppConfig>({
    strokeWidth: 4,
    strokeColor: '#3b82f6', // Tailwind blue-500
    isSmooth: true,
    animationDuration: 2,
    showGrid: true,
  });

  const svgRef = useRef<SVGSVGElement>(null);
  // Hidden paths for measuring length
  const measureRefs = useRef<(SVGPathElement | null)[]>([]);

  // --- Actions ---

  const addToHistory = (newPaths: PathLayer[]) => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newPaths);
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isPlaying) return; // Disable drawing while playing
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDrawing(true);
    const point = getRelativePoint(e);
    setCurrentPoints([point]);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawing) return;
    const point = getRelativePoint(e);
    
    // Performance: Don't add points if they are too close
    const lastPoint = currentPoints[currentPoints.length - 1];
    if (lastPoint && distance(lastPoint, point) < 2) return;

    setCurrentPoints(prev => [...prev, point]);
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDrawing) return;
    setIsDrawing(false);
    e.currentTarget.releasePointerCapture(e.pointerId);

    if (currentPoints.length > 1) {
      // Use config.isSmooth to determine generation method
      const d = generateSmoothPath(currentPoints, config.isSmooth);
      const newPath: PathLayer = {
        id: Date.now().toString(),
        points: currentPoints,
        d,
        color: config.strokeColor,
        width: config.strokeWidth,
        length: 0 // Will be updated via effect
      };
      
      const nextPaths = [...paths, newPath];
      setPaths(nextPaths);
      addToHistory(nextPaths);
    }
    setCurrentPoints([]);
  };

  const undo = useCallback(() => {
    if (isPlaying) return;
    if (historyIndex > 0) {
      setHistoryIndex(prev => prev - 1);
      setPaths(history[historyIndex - 1]);
    } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setPaths([]);
    }
  }, [history, historyIndex, isPlaying]);

  const redo = useCallback(() => {
    if (isPlaying) return;
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setPaths(history[newIndex]);
    }
  }, [history, historyIndex, isPlaying]);

  const clear = () => {
    if (isPlaying) return;
    setPaths([]);
    addToHistory([]);
  };

  // Helper to determine duration based on length
  const getPathDuration = (path: PathLayer) => {
    // Shorter lines draw faster, but minimum 0.5s to be visible
    return Math.max(0.5, path.length / 500);
  };

  const playAnimation = () => {
    if (paths.length === 0) return;
    
    // Calculate total duration to know when to reset state
    const totalDurationSec = paths.reduce((acc, p) => acc + getPathDuration(p), 0);
    
    setIsPlaying(false);
    // Force reflow/reset
    setTimeout(() => {
      setIsPlaying(true);
      
      // Automatically reset to "edit mode" when animation finishes
      setTimeout(() => {
        setIsPlaying(false);
      }, totalDurationSec * 1000); 
    }, 50);
  };

  // --- Helpers ---

  const getRelativePoint = (e: React.PointerEvent | PointerEvent): Point => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isPlaying) return; 

      const isCmdOrCtrl = e.metaKey || e.ctrlKey;
      if (isCmdOrCtrl && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
      }
      if ((isCmdOrCtrl && e.shiftKey && e.key.toLowerCase() === 'z') || (isCmdOrCtrl && e.key.toLowerCase() === 'y')) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, isPlaying]);

  // Measure path lengths whenever paths change
  useEffect(() => {
    const nextPaths = [...paths];
    let changed = false;

    nextPaths.forEach((path, index) => {
      const el = measureRefs.current[index];
      if (el && path.length === 0) {
        // Just added, needs measurement
        const len = el.getTotalLength();
        if (len > 0) {
            path.length = len;
            changed = true;
        }
      }
    });

    if (changed) {
        setPaths(nextPaths);
    }
  }, [paths.length, paths]); // Run when paths array length changes, or paths themselves if needed


  // --- Render Helpers ---
  
  // Calculate current SVG Path for the stroke being drawn
  const currentPathD = useMemo(() => {
    return generateSmoothPath(currentPoints, config.isSmooth);
  }, [currentPoints, config.isSmooth]);

  return (
    <div className="relative w-full h-screen flex flex-col overflow-hidden bg-gray-50">
      
      {/* Canvas Area */}
      <div className={`flex-1 relative overflow-hidden select-none touch-none ${config.showGrid ? 'bg-dot-pattern' : 'bg-white'}`}>
        <svg
          ref={svgRef}
          className={`absolute inset-0 w-full h-full ${isPlaying ? 'cursor-default' : 'cursor-crosshair'}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {/* Render Completed Paths */}
          {paths.map((path, index) => {
             const drawDuration = getPathDuration(path); 
             // Calculate start delay based on previous paths
             const delay = paths.slice(0, index).reduce((acc, p) => acc + getPathDuration(p), 0);
             
             const style: React.CSSProperties = isPlaying ? {
                 strokeDasharray: path.length,
                 strokeDashoffset: path.length,
                 animation: `draw-path ${drawDuration}s ease forwards ${delay}s`,
             } : {};

             return (
              <path
                key={path.id}
                d={path.d}
                fill="none"
                stroke={path.color}
                strokeWidth={path.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={style}
              />
            );
          })}

          {/* Render Current Drawing Stroke */}
          {isDrawing && (
            <path
              d={currentPathD}
              fill="none"
              stroke={config.strokeColor}
              strokeWidth={config.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.7}
            />
          )}

          {/* Hidden Paths for Measurement */}
          <defs>
              {paths.map((path, i) => (
                  <path 
                    key={`measure-${path.id}`}
                    ref={el => { measureRefs.current[i] = el; }}
                    d={path.d} 
                  />
              ))}
          </defs>
        </svg>

        {/* Floating Settings Panel (Right) */}
        <div className={`absolute top-6 right-6 flex flex-col gap-4 transition-opacity duration-300 ${isPlaying ? 'opacity-50 pointer-events-none' : 'opacity-100'}`}>
            <div className="bg-white/90 backdrop-blur-md border border-gray-200 shadow-xl rounded-xl p-5 w-64 transition-all hover:shadow-2xl">
                <div className="flex items-center gap-2 mb-4 text-gray-700 font-medium pb-2 border-b">
                    <IconSettings className="w-4 h-4" />
                    <span className="text-sm">Style</span>
                </div>
                
                {/* Shape Mode (Smooth vs Sharp) */}
                <div className="mb-4">
                    <label className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-2 block">Shape</label>
                    <div className="flex bg-gray-100 p-1 rounded-lg">
                        <button 
                            onClick={() => setConfig({...config, isSmooth: true})}
                            className={`flex-1 flex items-center justify-center gap-2 py-1.5 rounded-md text-xs font-medium transition-all ${config.isSmooth ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            title="Smooth curves (Basis Spline)"
                        >
                            <IconSmooth className="w-4 h-4" />
                            <span>Smooth</span>
                        </button>
                        <button 
                            onClick={() => setConfig({...config, isSmooth: false})}
                            className={`flex-1 flex items-center justify-center gap-2 py-1.5 rounded-md text-xs font-medium transition-all ${!config.isSmooth ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
                            title="Sharp lines (Original input)"
                        >
                            <IconSharp className="w-4 h-4" />
                            <span>Sharp</span>
                        </button>
                    </div>
                </div>

                {/* Stroke Width */}
                <div className="mb-4">
                    <div className="flex justify-between mb-1">
                        <label className="text-xs text-gray-500 font-medium uppercase tracking-wider">Width</label>
                        <span className="text-xs text-gray-900 font-mono">{config.strokeWidth}px</span>
                    </div>
                    <input 
                        type="range" 
                        min="1" 
                        max="20" 
                        step="0.5"
                        value={config.strokeWidth}
                        onChange={(e) => setConfig({...config, strokeWidth: Number(e.target.value)})}
                        className="w-full h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                    />
                </div>

                {/* Color Picker */}
                <div className="mb-4">
                    <label className="text-xs text-gray-500 font-medium uppercase tracking-wider mb-2 block">Color</label>
                    <div className="flex gap-2 flex-wrap">
                        {['#000000', '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'].map(c => (
                            <button
                                key={c}
                                onClick={() => setConfig({...config, strokeColor: c})}
                                className={`w-6 h-6 rounded-full border border-gray-100 shadow-sm transition-transform hover:scale-110 ${config.strokeColor === c ? 'ring-2 ring-offset-1 ring-blue-500 scale-110' : ''}`}
                                style={{ backgroundColor: c }}
                            />
                        ))}
                    </div>
                </div>

                {/* Toggles */}
                <div className="flex items-center justify-between mt-6">
                    <span className="text-xs text-gray-600 font-medium">Show Grid</span>
                    <button 
                        onClick={() => setConfig({...config, showGrid: !config.showGrid})}
                        className={`w-10 h-5 rounded-full relative transition-colors ${config.showGrid ? 'bg-blue-500' : 'bg-gray-300'}`}
                    >
                        <span className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${config.showGrid ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                </div>
            </div>
        </div>

        {/* Floating Toolbar (Bottom Center) */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2">
            <div className="flex items-center gap-1 bg-white/90 backdrop-blur-md border border-gray-200 shadow-2xl rounded-2xl p-1.5">
                
                {/* Draw Mode Indicator */}
                <div className={`p-2.5 rounded-xl bg-gray-100 text-blue-600 ${isPlaying ? 'opacity-50' : ''}`} title="Pen Tool">
                    <IconPen className="w-5 h-5" />
                </div>

                <div className="w-px h-6 bg-gray-300 mx-1"></div>

                <button 
                    onClick={undo}
                    disabled={isPlaying || historyIndex < 0}
                    className="p-2.5 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent transition"
                    title="Undo (Cmd+Z)"
                >
                    <IconRotateCcw className="w-5 h-5" />
                </button>

                <button 
                    onClick={redo}
                    disabled={isPlaying || historyIndex >= history.length - 1}
                    className="p-2.5 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 disabled:opacity-30 disabled:hover:bg-transparent transition"
                    title="Redo (Cmd+Shift+Z)"
                >
                    <IconRotateCw className="w-5 h-5" />
                </button>

                <button 
                    onClick={clear}
                    disabled={isPlaying || paths.length === 0}
                    className="p-2.5 rounded-xl text-gray-600 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 disabled:hover:bg-transparent transition"
                    title="Clear Canvas"
                >
                    <IconTrash className="w-5 h-5" />
                </button>

                <div className="w-px h-6 bg-gray-300 mx-1"></div>

                <button 
                    onClick={playAnimation}
                    disabled={paths.length === 0 || isPlaying}
                    className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all
                        ${isPlaying 
                            ? 'bg-blue-100 text-blue-700 cursor-default' 
                            : 'bg-blue-600 text-white hover:bg-blue-700 shadow-md shadow-blue-200'
                        } disabled:opacity-50 disabled:shadow-none`}
                >
                    <IconPlay className={`w-4 h-4 ${isPlaying ? 'fill-current' : ''}`} />
                    {isPlaying ? 'Playing...' : 'Play'}
                </button>

                 <div className="w-px h-6 bg-gray-300 mx-1"></div>

                <button 
                    onClick={() => setShowExport(true)}
                    disabled={paths.length === 0}
                    className="p-2.5 rounded-xl text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition disabled:opacity-50"
                    title="Export SVG"
                >
                    <IconDownload className="w-5 h-5" />
                </button>

            </div>
        </div>
      </div>

      <ExportModal 
        isOpen={showExport} 
        onClose={() => setShowExport(false)} 
        paths={paths} 
        width={svgRef.current?.getBoundingClientRect().width || 800} 
        height={svgRef.current?.getBoundingClientRect().height || 600} 
      />
    </div>
  );
};

export default App;