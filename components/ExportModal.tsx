import React, { useState } from 'react';
import { PathLayer } from '../types';
import { IconX, IconCopy } from './Icons';

interface ExportModalProps {
  paths: PathLayer[];
  isOpen: boolean;
  onClose: () => void;
  width: number;
  height: number;
}

const ExportModal: React.FC<ExportModalProps> = ({ paths, isOpen, onClose, width, height }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // Generate SVG Code
  const generateSvgCode = () => {
    // Keyframes are required for the animation to work
    const styleBlock = `  <style>\n    @keyframes draw { to { stroke-dashoffset: 0; } }\n  </style>`;
    
    // We calculate dasharray based on actual length for better precision
    const pathElements = paths.map((p, i) => {
        const length = Math.ceil(p.length);
        const delay = (i * 0.5).toFixed(1); // Stagger animations
        return `  <path \n    d="${p.d}" \n    fill="none" \n    stroke="${p.color}" \n    stroke-width="${p.width}" \n    stroke-linecap="round" \n    stroke-linejoin="round"\n    style="stroke-dasharray: ${length}; stroke-dashoffset: ${length}; animation: draw ${Math.max(1, length / 300)}s ease forwards ${delay}s;"\n  />`;
    }).join('\n');

    // Added width="100%" height="auto" for responsive preview, and included ${styleBlock}
    return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="auto" fill="none" xmlns="http://www.w3.org/2000/svg">\n${styleBlock}\n${pathElements}\n</svg>`;
  };

  const code = generateSvgCode();

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold text-gray-800">Export Animated SVG</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full transition">
            <IconX className="w-5 h-5 text-gray-500" />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto bg-gray-50 flex-1">
          <div className="mb-4">
             <p className="text-sm text-gray-500 mb-2">Preview (Scaled Down)</p>
             <div className="border rounded-lg bg-white p-4 flex items-center justify-center">
                <div dangerouslySetInnerHTML={{ __html: code }} className="w-full max-w-[300px]" />
             </div>
          </div>

          <div className="relative">
            <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg text-sm overflow-x-auto font-mono leading-relaxed border border-gray-700">
              {code}
            </pre>
            <button 
              onClick={handleCopy}
              className="absolute top-3 right-3 flex items-center gap-2 px-3 py-1.5 bg-white text-gray-900 rounded-md text-xs font-medium hover:bg-gray-100 transition shadow-sm"
            >
              <IconCopy className="w-3.5 h-3.5" />
              {copied ? "Copied!" : "Copy Code"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExportModal;