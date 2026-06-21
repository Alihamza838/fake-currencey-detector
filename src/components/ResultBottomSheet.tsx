import React from 'react';
import { ScanResult } from '../types/scanner';
import { Check, X, ShieldCheck, ShieldAlert, RotateCcw, Landmark, Info, Calendar, Zap, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ResultBottomSheetProps {
  result: ScanResult | null;
  onClose: () => void;
  onRetry: () => void;
}

export const ResultBottomSheet: React.FC<ResultBottomSheetProps> = ({ result, onClose, onRetry }) => {
  if (!result) return null;

  const isReal = result.verdict === 'REAL_AUTHENTIC';

  const markLabels = {
    fluorescentThread: 'UV Fluorescent Thread (Phosphor)',
    paperInkReflection: 'Paper Ink Light Contrast Reflection',
    watermarkPresence: 'Multitone Watermark Presence',
    microprinting: 'Microprint Resolution Detail',
    colorShiftInk: 'Optically Variable Color-Shift Ink',
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end justify-center transition-opacity duration-300">
        <div 
          onClick={onClose} 
          className="absolute inset-0 cursor-pointer"
          aria-label="Close bottom sheet backdrop"
        />

        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 220 }}
          className="relative w-full max-w-lg bg-[#111827] text-slate-100 dark:bg-[#111827] border-t-4 border-orange-500 rounded-t-[2.5rem] shadow-2xl z-50 outline-none max-h-[92vh] overflow-y-auto"
        >
          {/* Draggable indicator bar */}
          <div className="flex justify-center py-3">
            <div className="w-12 h-1.5 bg-slate-700/60 rounded-full" />
          </div>

          <div className="p-6 pt-2">
            {/* Verdict Header Alert */}
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center p-4 rounded-full mb-3 bg-slate-800">
                {isReal ? (
                  <ShieldCheck className="h-16 w-16 text-emerald-500 stroke-[2] animate-bounce" />
                ) : (
                  <ShieldAlert className="h-16 w-16 text-rose-500 stroke-[2] animate-pulse" />
                )}
              </div>

              <h2 className="text-2xl font-sans font-bold tracking-tight">
                {isReal ? 'VERDICT: GENUINE' : 'VERDICT: SUSPECT NOTE'}
              </h2>
              <p className="text-sm font-mono text-slate-400 mt-1 uppercase tracking-wider">
                Consensus Verdict Settle • Confidence {result.confidence}%
              </p>
            </div>

            {/* Currency Value Card */}
            <div className="bg-slate-800/80 rounded-2xl p-4 mb-5 border border-slate-700/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-3 bg-orange-600/10 text-orange-500 rounded-xl">
                  <Landmark className="h-6 w-6" />
                </div>
                <div>
                  <div className="text-xs text-slate-400 font-mono uppercase tracking-wider">DENOMINATION</div>
                  <div className="text-lg font-bold text-slate-100">
                    {result.currency} {result.denomination}
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <span className={`inline-flex px-3 py-1 rounded-full text-xs font-mono font-medium border ${
                  isReal 
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                    : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                }`}>
                  {isReal ? 'REAL BILL' : 'COUNTERFEIT RISK'}
                </span>
              </div>
            </div>

            {/* Checklist of Security Marks */}
            <h3 className="text-sm font-mono font-semibold text-slate-400 uppercase tracking-widest mb-3">
              SECURITY REGISTRATION MARKS:
            </h3>

            <div className="space-y-2.5 mb-6">
              {Object.entries(result.securityMarks).map(([key, value]) => {
                const isPassed = value === true;
                return (
                  <div 
                    key={key} 
                    className="flex items-center justify-between p-3 rounded-xl bg-slate-800/40 border border-slate-700/30 hover:bg-slate-800/60 transition-colors"
                  >
                    <span className="text-sm text-slate-300 font-medium">
                      {markLabels[key as keyof typeof markLabels] || key}
                    </span>
                    <span className={`flex items-center gap-1 text-xs font-mono font-semibold py-1 px-2.5 rounded-lg ${
                      isPassed 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                        : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {isPassed ? (
                        <>
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          PASS
                        </>
                      ) : (
                        <>
                          <X className="h-3.5 w-3.5 stroke-[3]" />
                          FAIL
                        </>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Live Analytics Captured */}
            <h3 className="text-sm font-mono font-semibold text-slate-400 uppercase tracking-widest mb-3">
              SPECTROMETRIC PHYSICAL METRICS:
            </h3>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-slate-800/30 border border-slate-700/40 rounded-xl p-3">
                <div className="text-[10px] text-slate-500 font-mono uppercase">LUMINANCE LEVEL</div>
                <div className="text-base font-bold text-slate-200 mt-0.5">
                  {result.rawLuminance !== undefined ? `${result.rawLuminance} Lux` : '84.2%'}
                </div>
              </div>

              <div className="bg-slate-800/30 border border-slate-700/40 rounded-xl p-3">
                <div className="text-[10px] text-slate-500 font-mono uppercase">CHROMATIC DOMINANCE</div>
                <div className="text-sm font-bold text-slate-200 mt-1 truncate">
                  {result.colorDominance || 'Neutral Multi-Tone'}
                </div>
              </div>

              <div className="bg-slate-800/30 border border-slate-700/40 rounded-xl p-3 col-span-2 flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-slate-500 font-mono uppercase">SIGNAL VERIFICATION TIMESTAMP</div>
                  <div className="text-xs text-slate-300 font-mono mt-0.5">
                    {new Date(result.timestamp).toLocaleTimeString()}
                  </div>
                </div>
                <Calendar className="h-4 w-4 text-slate-500" />
              </div>
            </div>

            {/* Counterfeit Risk Advice */}
            {!isReal && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 mb-6 flex gap-3 text-amber-200 text-xs">
                <Info className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>Validation alert:</strong> This banknote fails critical multitone watermark checks or exhibits unnatural paper-light reflection patterns. Turn on <strong>UV Mode</strong> and inspect the glowing vertical thread in a dark room.
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                id="reset-scan-btn"
                onClick={onRetry}
                className="flex-1 py-3.5 px-4 bg-orange-600 hover:bg-orange-500 active:scale-95 text-white font-semibold rounded-xl transition duration-300 flex items-center justify-center gap-2 shadow-lg shadow-orange-600/30"
              >
                <RotateCcw className="h-5 w-5" />
                <span>Scan New Note</span>
              </button>

              <button
                id="close-bottom-sheet-btn"
                onClick={onClose}
                className="py-3.5 px-5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium rounded-xl transition duration-300 border border-slate-700/50"
              >
                Dismiss
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
export default ResultBottomSheet;
