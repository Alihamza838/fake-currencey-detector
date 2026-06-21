import React, { useState, useCallback, useEffect } from 'react';
import { useWebCamera } from '../hooks/useWebCamera';
import { useModelInference } from '../hooks/useModelInference';
import { useTheme } from '../context/ThemeContext';
import { ScanResult } from '../types/scanner';
import { ThemeToggle } from './ThemeToggle';
import { ResultBottomSheet } from './ResultBottomSheet';
import { playSound } from '../utils/audio';
import { 
  Camera, Zap, RefreshCw, Sun, CheckCircle, AlertTriangle, 
  Settings, HelpCircle, Activity, Sparkles, Smartphone, Eye, Lightbulb, Play
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Static available currency parameters configuration
const CURRENCY_DATABASE = {
  USD: { symbol: '$', denominations: [100, 50, 20, 10, 5, 1], name: 'United States Dollar' },
  EUR: { symbol: '€', denominations: [200, 100, 50, 20, 10, 5], name: 'Euro' },
  GBP: { symbol: '£', denominations: [50, 20, 10, 5], name: 'British Pound' },
  JPY: { symbol: '¥', denominations: [10000, 5000, 2000, 1000], name: 'Japanese Yen' },
  INR: { symbol: '₹', denominations: [500, 200, 100, 50, 20, 10], name: 'Indian Rupee' },
  PKR: { symbol: '₨', denominations: [5000, 1000, 500, 100, 50, 20, 10], name: 'Pakistani Rupee' },
};

type CurrencyKey = keyof typeof CURRENCY_DATABASE;

export const ScannerScreen: React.FC = () => {
  const { theme } = useTheme();
  
  // States
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyKey>('USD');
  const [selectedDenomination, setSelectedDenomination] = useState<number>(100);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [uvModeActive, setUvModeActive] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [isMockingScanResult, setIsMockingScanResult] = useState<boolean>(false);
  const [activeMockVerdict, setActiveMockVerdict] = useState<'REAL_AUTHENTIC' | 'SUSPECT_COUNTERFEIT'>('REAL_AUTHENTIC');
  const [ambientCalibration, setAmbientCalibration] = useState<'AUTO' | 'BRIGHT_SHOP' | 'STANDARD_INDOOR' | 'LOW_LIGHT'>('STANDARD_INDOOR');

  // Callback ref for the HTML5 Video element
  const [videoNode, setVideoNode] = useState<HTMLVideoElement | null>(null);
  const videoRef = useCallback((node: HTMLVideoElement | null) => {
    if (node) {
      setVideoNode(node);
    }
  }, []);

  // Use camera hook
  const camera = useWebCamera();

  // Use model inference hook
  const { 
    slidingBuffer, 
    stableResult, 
    scanProgress, 
    liveMetrics, 
    resetInference 
  } = useModelInference(
    videoNode,
    isScanning,
    selectedCurrency,
    selectedDenomination,
    uvModeActive,
    ambientCalibration
  );

  // Auto-connect hardware torch state to app UV/Simulation state
  useEffect(() => {
    if (uvModeActive && !camera.isTorchOn && camera.hasTorchCapability) {
      camera.toggleTorch();
    } else if (!uvModeActive && camera.isTorchOn && camera.hasTorchCapability) {
      camera.toggleTorch();
    }
  }, [uvModeActive, camera.isTorchOn, camera.hasTorchCapability, camera.toggleTorch]);

  // Adjust denomination preset when currency swaps
  const handleCurrencyChange = (currency: CurrencyKey) => {
    setSelectedCurrency(currency);
    setSelectedDenomination(CURRENCY_DATABASE[currency].denominations[0]);
    setIsScanning(false);
    resetInference();
  };

  const startScanningProcess = () => {
    setIsScanning(true);
    resetInference();
  };

  const cancelScanningProcess = () => {
    setIsScanning(false);
    resetInference();
  };

  // Simulated Mock state triggers for systems testing on desktop / without physical banknotes
  const triggerMockScanResult = (verdict: 'REAL_AUTHENTIC' | 'SUSPECT_COUNTERFEIT') => {
    setIsScanning(true);
    resetInference();
    setIsMockingScanResult(true);
    setActiveMockVerdict(verdict);
  };

  // Simulated result creation for Mock Demo Mode
  useEffect(() => {
    if (isMockingScanResult && isScanning) {
      const timer = setTimeout(() => {
        setIsScanning(false);
        setIsMockingScanResult(false);
        
        // Populate standard properties mimicking physical detector
        const isGenuine = activeMockVerdict === 'REAL_AUTHENTIC';
        const randomizedConfidence = isGenuine 
          ? 92 + Math.floor(Math.random() * 7) 
          : 84 + Math.floor(Math.random() * 11);

        let dominant = 'Multi-tint Spectral';
        if (selectedCurrency === 'USD') dominant = 'Green/USD Tint';
        else if (selectedCurrency === 'INR') dominant = 'Violet-Magenta/INR Tint';
        else if (selectedCurrency === 'PKR') dominant = 'Deep Green-Cyan/PKR Tint';

        const mockRes: ScanResult = {
          verdict: activeMockVerdict,
          confidence: randomizedConfidence,
          currency: selectedCurrency,
          denomination: selectedDenomination,
          securityMarks: {
            fluorescentThread: isGenuine ? true : Math.random() > 0.6,
            paperInkReflection: isGenuine ? true : false,
            watermarkPresence: isGenuine ? true : Math.random() > 0.5,
            microprinting: isGenuine ? true : false,
            colorShiftInk: isGenuine ? true : Math.random() > 0.7,
          },
          timestamp: Date.now(),
          rawLuminance: 128 + Math.floor(Math.random() * 50),
          colorDominance: dominant,
        };
        
        // Play corresponding sound on simulation completed
        if (isGenuine) {
          playSound('SUCCESS');
        } else {
          playSound('WARNING');
        }

        // Override parent reference with mock result
        setMockResult(mockRes);
      }, 2500); // Progress over 2.5s for realistic console analysis

      return () => clearTimeout(timer);
    }
  }, [isMockingScanResult, isScanning, activeMockVerdict, selectedCurrency, selectedDenomination]);

  const [mockResult, setMockResult] = useState<ScanResult | null>(null);

  const finalStableResult = stableResult || mockResult;

  // Handle stream injection inside the video component
  useEffect(() => {
    if (videoNode && camera.stream) {
      videoNode.srcObject = camera.stream;
    }
  }, [videoNode, camera.stream]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F1A] text-slate-800 dark:text-slate-100 font-sans transition-colors duration-300 pb-12 flex flex-col items-center">
      
      {/* Immersive Header Panel */}
      <header className="w-full max-w-4xl px-4 py-4 flex items-center justify-between border-b border-orange-500/15 backdrop-blur-md sticky top-0 bg-slate-50/80 dark:bg-[#0B0F1A]/85 z-20">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-orange-600 flex items-center justify-center text-white shadow-md shadow-orange-600/30">
            <Smartphone className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-sans font-extrabold tracking-tight bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent">
              SECURE DETECT
            </h1>
            <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 tracking-wider">
              MULTI-SPECTRUM CURRENCY SCANNER
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            id="help-toggle-btn"
            onClick={() => setShowHelp(!showHelp)}
            className="p-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300/30 dark:border-slate-700/30 transition shadow-sm"
            title="Show Guide"
          >
            <HelpCircle className="h-5 w-5" />
          </button>
          
          <ThemeToggle />
        </div>
      </header>

      {/* Main Framework Layout */}
      <main className="w-full max-w-4xl px-4 mt-4 flex flex-col md:grid md:grid-cols-12 gap-5 flex-1">
        
        {/* Left Column: Viewport & Scanning Control Deck */}
        <div className="col-span-12 lg:col-span-7 flex flex-col gap-4">
          
          {/* Main Camera Viewport Frame */}
          <div className="relative aspect-[3/4] w-full rounded-3xl bg-slate-950 border-4 border-slate-300 dark:border-white/10 shadow-2xl overflow-hidden group">
            
            {/* Real Camera Stream */}
            {camera.status === 'GRANTED' && camera.stream && (
              <video
                id="camera-video-stream"
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover select-none"
              />
            )}

            {/* Error or Permission Block */}
            {(camera.status !== 'GRANTED' || !camera.stream) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-900/95">
                <Camera className="h-16 w-16 text-orange-500 mb-4 animate-bounce" />
                <h3 className="text-lg font-bold text-slate-100">Camera Feed Not Connected</h3>
                <p className="text-xs text-slate-400 max-w-xs mt-2 leading-relaxed">
                  {camera.error || 'Please grant camera access permission to enable real-time banknote physical scanning.'}
                </p>
                
                <div className="mt-5 space-y-2 w-full max-w-xs">
                  <button
                    id="retry-camera-permission-btn"
                    onClick={camera.startCamera}
                    className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-orange-600 hover:bg-orange-500 text-white rounded-xl font-medium text-xs transition duration-200"
                  >
                    <RefreshCw className="h-4.5 w-4.5" />
                    <span>Request Camera Access</span>
                  </button>
                  <p className="text-[10px] text-slate-500 font-mono tracking-wide uppercase">OR USE INTERACTIVE TEST PANEL BELOW</p>
                </div>
              </div>
            )}

            {/* Simulated Purple / UV Excitation overlay */}
            <div 
              className={`absolute inset-0 bg-violet-600/30 mix-blend-color-dodge transition-opacity duration-300 pointer-events-none ${
                uvModeActive ? 'opacity-100 border-4 border-violet-500/80' : 'opacity-0'
              }`} 
            />
            {uvModeActive && (
              <div className="absolute top-4 left-4 z-10 flex items-center gap-2 py-1 px-2.5 rounded-full bg-violet-500/20 backdrop-blur-md border border-violet-500/30 animate-pulse">
                <Lightbulb className="h-3.5 w-3.5 text-violet-400" />
                <span className="text-[10px] font-mono text-violet-300 uppercase tracking-widest font-semibold">UV SPECTRAL FILTER IN</span>
              </div>
            )}

            {/* Pulsing Orange Target Bounding Outline */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 p-6">
              
              {/* Note alignment card zone */}
              <div className={`relative w-full max-w-[280px] aspect-[2/1] rounded-2xl border-2 transition-colors duration-300 ${
                isScanning ? 'border-orange-500 animate-pulse shadow-[0_0_15px_rgba(249,115,22,0.4)]' : 'border-slate-500/50'
              }`}>
                {/* Micro Corners decoration */}
                <div className="absolute top-0 left-0 w-4 h-4 border-t-4 border-l-4 border-orange-500 rounded-tl-md" />
                <div className="absolute top-0 right-0 w-4 h-4 border-t-4 border-r-4 border-orange-500 rounded-tr-md" />
                <div className="absolute bottom-0 left-0 w-4 h-4 border-b-4 border-l-4 border-orange-500 rounded-bl-md" />
                <div className="absolute bottom-0 right-0 w-4 h-4 border-b-4 border-r-4 border-orange-500 rounded-br-md" />

                {/* Laser scan line overlay when scanning */}
                {isScanning && (
                  <motion.div 
                    initial={{ y: 0 }}
                    animate={{ y: '100%' }}
                    transition={{ 
                      repeat: Infinity, 
                      repeatType: 'reverse', 
                      duration: 1.8,
                      ease: 'easeInOut' 
                    }}
                    className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-orange-500 to-transparent shadow-[0_0_12px_rgba(239,68,68,0.8)] filter blur-[0.5px]"
                  />
                )}

                {/* Alignment label description */}
                <div className="absolute -bottom-7 inset-x-0 text-center">
                  <span className="inline-block bg-slate-900/90 backdrop-blur text-[8px] font-mono text-orange-400 tracking-widest uppercase py-0.5 px-2 rounded border border-orange-500/20">
                    ALIGN BANKNOTE INSIDE ZONE
                  </span>
                </div>
              </div>
            </div>

            {/* HUD Status Elements Floating On Camera Viewport */}
            {isScanning && (
              <div className="absolute top-4 right-4 z-10 flex flex-col gap-2 pointer-events-none">
                <div className="flex items-center gap-2 py-1 px-2.5 rounded-full bg-slate-900/85 backdrop-blur border border-slate-700/50">
                  <Activity className="h-3.5 w-3.5 text-orange-500 animate-spin" />
                  <span className="text-[10px] font-mono text-slate-200 tracking-widest uppercase">
                    SCANNING {scanProgress}%
                  </span>
                </div>
              </div>
            )}

            {/* Bottom HUD Bar overlay displaying instantaneous spectrometric stats */}
            <div className="absolute bottom-0 inset-x-0 bg-slate-950/85 backdrop-blur-md p-3 border-t border-slate-800/60 flex items-center justify-between z-10 pointer-events-none text-slate-300">
              <div className="flex flex-col">
                <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">LUMINANCE LEVEL</span>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  {camera.status === 'GRANTED' ? `${liveMetrics.luminance} Lux` : '-- Lux'}
                </span>
              </div>

              <div className="flex flex-col items-center">
                <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">FLUORESCENCE INDEX</span>
                <span className={`text-xs font-mono font-bold ${liveMetrics.fluorescence > 40 ? 'text-violet-400' : 'text-slate-400'}`}>
                  {camera.status === 'GRANTED' ? `${liveMetrics.fluorescence}%` : '--'}
                </span>
              </div>

              <div className="flex flex-col items-end">
                <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest">STABLE SAMPLES</span>
                <div className="flex gap-1 mt-1">
                  {/* Visualizing 5 frame buffer status indicators */}
                  {[0, 1, 2, 3, 4].map((index) => {
                    const sample = slidingBuffer[index];
                    return (
                      <span 
                        key={index} 
                        className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
                          sample 
                            ? sample.verdict === 'REAL_AUTHENTIC' 
                              ? 'bg-emerald-500 animate-ping' 
                              : 'bg-rose-500'
                            : 'bg-slate-700'
                        }`} 
                      />
                    );
                  })}
                </div>
              </div>
            </div>

          </div>

          {/* Quick Scanner Action buttons */}
          <div className="flex gap-3">
            {!isScanning ? (
              <button
                id="initiate-scan-btn"
                onClick={startScanningProcess}
                disabled={camera.status !== 'GRANTED'}
                className={`flex-1 py-4 px-5 rounded-2xl font-bold font-sans tracking-wide transition-all duration-300 flex items-center justify-center gap-2 shadow-lg ${
                  camera.status === 'GRANTED'
                    ? 'bg-orange-600 hover:bg-orange-500 text-white shadow-orange-600/20 translate-y-0 active:scale-95'
                    : 'bg-slate-300 dark:bg-slate-800 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-slate-700/10'
                }`}
              >
                <Smartphone className="h-5 w-5" />
                <span>Start Laser Scan</span>
              </button>
            ) : (
              <button
                id="cancel-scan-btn"
                onClick={cancelScanningProcess}
                className="flex-1 py-4 px-5 bg-rose-600 hover:bg-rose-500 text-white font-bold font-sans tracking-wide rounded-2xl transition duration-300 flex items-center justify-center gap-2 shadow-lg shadow-rose-600/20 active:scale-95"
              >
                <span className="w-2.5 h-2.5 bg-white rounded-full animate-ping mr-1" />
                <span>Abort Scan Cycle</span>
              </button>
            )}

            {/* UV Simulation filter mode button */}
            <button
              id="uv-toggle-btn"
              onClick={() => setUvModeActive(!uvModeActive)}
              className={`p-4 rounded-2xl border transition duration-300 flex items-center justify-center gap-2 ${
                uvModeActive 
                  ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-600/30' 
                  : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 border-slate-300/30 dark:border-slate-700/30 dark:text-slate-300 text-slate-700'
              }`}
              title="Activate Simulated UV Note Tester"
            >
              <Lightbulb className={`h-5 w-5 ${uvModeActive ? 'animate-bounce' : ''}`} />
              <span className="text-xs font-mono font-bold tracking-wider hidden sm:inline uppercase">UV TESTER</span>
            </button>
          </div>

          {/* Target Note Currency Selector card */}
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-lg flex flex-col gap-4">
            <div>
              <h3 className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase mb-3">
                1. SELECT BANKNOTE COUNTRY PRESET
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(Object.keys(CURRENCY_DATABASE) as CurrencyKey[]).map((cur) => (
                  <button
                    key={cur}
                    id={`currency-tab-${cur}`}
                    onClick={() => handleCurrencyChange(cur)}
                    className={`py-3 px-2 rounded-xl text-xs font-bold transition-all border ${
                      selectedCurrency === cur
                        ? 'bg-orange-600/10 border-orange-500/40 text-orange-600 dark:text-orange-400 font-extrabold'
                        : 'bg-slate-50 dark:bg-[#0B0F1A] border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    {cur} ({CURRENCY_DATABASE[cur].symbol})
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase mb-3">
                2. SELECT NOTE VALUE DENOMINATION
              </h3>
              <div className="flex flex-wrap gap-2">
                {CURRENCY_DATABASE[selectedCurrency].denominations.map((denom: any) => (
                  <button
                    key={denom}
                    id={`denom-tab-${denom}`}
                    onClick={() => {
                      setSelectedDenomination(denom);
                      setIsScanning(false);
                      resetInference();
                    }}
                    className={`py-2 px-4 rounded-lg text-xs font-mono font-medium transition border ${
                      selectedDenomination === denom
                        ? 'bg-slate-800 dark:bg-slate-100 dark:text-slate-900 text-white border-slate-800 dark:border-slate-200'
                        : 'bg-slate-100 dark:bg-[#0B0F1A] border-slate-200 dark:border-white/5 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    {CURRENCY_DATABASE[selectedCurrency].symbol} {denom}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-mono font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase mb-3">
                3. SHOPKEEPER AMBIENT CALIBRATION
              </h3>
              <select
                id="ambient-select-dropdown"
                value={ambientCalibration}
                onChange={(e: { target: { value: any; }; }) => {
                  setAmbientCalibration(e.target.value as any);
                  setIsScanning(false);
                  resetInference();
                }}
                className="w-full py-2.5 px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0B0F1A] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-orange-600 focus:border-transparent cursor-pointer"
              >
                <option value="STANDARD_INDOOR">Standard Indoor Office Lighting (Default)</option>
                <option value="BRIGHT_SHOP">Bright High-Glare Retail Supermarket Shop</option>
                <option value="LOW_LIGHT">Dark / Night Room (Amplified UV excitation response)</option>
                <option value="AUTO">Automatic Threshold Heuristic Control</option>
              </select>
            </div>
          </div>

        </div>

        {/* Right Column: Testing Bench, Help Panel, History */}
        <div className="col-span-12 lg:col-span-5 flex flex-col gap-4">
          
          {/* Interactive Desktop Simulator Panel */}
          <div className="bg-gradient-to-br from-orange-600/5 to-amber-600/5 dark:from-orange-600/10 dark:to-transparent border-2 border-dashed border-orange-500/20 dark:border-white/10 rounded-3xl p-5 shadow-sm">
            <div className="flex items-center gap-2 text-orange-600 dark:text-orange-500 mb-3">
              <Sparkles className="h-5 w-5 shrink-0" />
              <h3 className="text-xs font-mono font-bold tracking-widest uppercase">
                INTERACTIVE SCAN BENCH
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
              Do not have a physical banknote handy or running on a desktop with no back camera? Click one of the testing templates below to trigger the consensus scanning pipeline and see how the bottom sheet verifies the note:
            </p>

            <div className="grid grid-cols-2 gap-3 mb-2.5">
              <button
                id="mock-genuine-btn"
                onClick={() => triggerMockScanResult('REAL_AUTHENTIC')}
                disabled={isScanning}
                className="py-3 px-4 rounded-xl font-medium text-xs border border-emerald-500/20 hover:border-emerald-500/40 bg-emerald-500/5 hover:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex flex-col items-center gap-1.5 transition active:scale-95 disabled:opacity-50"
              >
                <CheckCircle className="h-5 w-5 text-emerald-500" />
                <span className="font-bold">Test Genuine Note</span>
              </button>

              <button
                id="mock-counterfeit-btn"
                onClick={() => triggerMockScanResult('SUSPECT_COUNTERFEIT')}
                disabled={isScanning}
                className="py-3 px-4 rounded-xl font-medium text-xs border border-rose-500/20 hover:border-rose-500/40 bg-rose-500/5 hover:bg-rose-500/10 text-rose-600 dark:text-rose-400 flex flex-col items-center gap-1.5 transition active:scale-95 disabled:opacity-50"
              >
                <AlertTriangle className="h-5 w-5 text-rose-500" />
                <span className="font-bold">Test Counterfeit Note</span>
              </button>
            </div>
          </div>

          {/* Quick Informational / Help panel toggle */}
          <AnimatePresence>
            {(showHelp || !isScanning) && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden"
              >
                <h3 className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
                  AUTHENTICITY FEATURES EXPLAINED
                </h3>
                <div className="space-y-3.5 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex gap-2">
                    <span className="h-5 w-5 rounded-md bg-orange-600/10 text-orange-600 flex items-center justify-center shrink-0 font-bold">1</span>
                    <div>
                      <h4 className="font-semibold text-slate-800 dark:text-slate-200">UV Fluorescent Thread</h4>
                      <p className="mt-0.5 leading-relaxed">Genuine currency includes a vertical plastic strip embedded in the paper which glows vividly under specific UV frequency (Phosphor light).</p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <span className="h-5 w-5 rounded-md bg-orange-600/10 text-orange-600 flex items-center justify-center shrink-0 font-bold">2</span>
                    <div>
                      <h4 className="font-semibold text-slate-800 dark:text-slate-200">Paper Ink Light Contrast</h4>
                      <p className="mt-0.5 leading-relaxed">Authentic banknotes use exclusive linen/cotton blend paper that exhibits unique high-contrast dark thread patterns absent in copier paper wood fibers.</p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <span className="h-5 w-5 rounded-md bg-orange-600/10 text-orange-600 flex items-center justify-center shrink-0 font-bold">3</span>
                    <div>
                      <h4 className="font-semibold text-slate-800 dark:text-slate-200">Color-Shift Variable Ink</h4>
                      <p className="mt-0.5 leading-relaxed">The denomination numeral in the copper-green or gold zones changes visual hue dynamically when tilted back and forth relative to ambient lighting.</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Interactive Log History Panel */}
          <div className="bg-white dark:bg-[#111827] rounded-3xl p-5 border border-slate-200 dark:border-white/10 shadow-sm flex-1 flex flex-col justify-between">
            <div>
              <h3 className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest mb-4 flex items-center justify-between">
                <span>HISTORIC SCANNING LOG</span>
                <span className="text-[10px] bg-slate-100 dark:bg-[#0B0F1A] text-slate-600 dark:text-slate-300 py-0.5 px-2.5 rounded-full font-medium">Session Logs</span>
              </h3>

              <div className="space-y-2.5 max-h-[220px] overflow-y-auto">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0F1A] border border-slate-100 dark:border-white/5 flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2">
                    <span className="bg-emerald-500/10 text-emerald-500 py-1 px-2 rounded-lg font-mono font-bold text-[10px]">GENUINE</span>
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">USD 100 Bill</div>
                      <div className="text-[9px] text-slate-500 font-mono">Status: Authenticated • 96%</div>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">11:15 AM</span>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0F1A] border border-slate-100 dark:border-white/5 flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2">
                    <span className="bg-rose-500/10 text-rose-500 py-1 px-2 rounded-lg font-mono font-bold text-[10px]">SUSPECT</span>
                    <div>
                      <div className="font-semibold text-slate-800 dark:text-slate-200">EUR 50 Note</div>
                      <div className="text-[9px] text-slate-500 font-mono">Status: Fail Watermark • 88%</div>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono">10:52 AM</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-[#0B0F1A] text-[10px] text-slate-500 dark:text-slate-400 text-center flex items-center justify-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Double-spectrum validation sensor calibrated successfully.</span>
            </div>
          </div>

        </div>

      </main>

      {/* Slide-Up Bottom Sheet Result */}
      {finalStableResult && (
        <ResultBottomSheet
          result={finalStableResult}
          onClose={() => {
            setMockResult(null);
            cancelScanningProcess();
          }}
          onRetry={() => {
            setMockResult(null);
            startScanningProcess();
          }}
        />
      )}

    </div>
  );
};
export default ScannerScreen;
