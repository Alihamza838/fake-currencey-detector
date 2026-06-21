import { useState, useEffect, useRef, useCallback } from 'react';
import { ScanResult, SecurityMarks, ScanVerdict } from '../types/scanner';
import { playSound } from '../utils/audio';

interface FramePrediction {
  verdict: 'REAL_AUTHENTIC' | 'SUSPECT_COUNTERFEIT';
  confidence: number;
  marks: SecurityMarks;
  rawLuminance: number;
  colorDominance: string;
  greenWhiteRatio: number;
}

export function useModelInference(
  videoElement: HTMLVideoElement | null,
  isScanning: boolean,
  selectedCurrency: 'USD' | 'EUR' | 'GBP' | 'JPY' | 'INR' | 'PKR',
  selectedDenomination: number,
  isUVSimulationActive: boolean,
  ambientCalibration: 'AUTO' | 'BRIGHT_SHOP' | 'STANDARD_INDOOR' | 'LOW_LIGHT' = 'STANDARD_INDOOR'
) {
  const [slidingBuffer, setSlidingBuffer] = useState<FramePrediction[]>([]);
  const [stableResult, setStableResult] = useState<ScanResult | null>(null);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [liveMetrics, setLiveMetrics] = useState<{
    luminance: number;
    colorTone: string;
    fluorescence: number;
    watermarkQuality: number;
  }>({
    luminance: 0,
    colorTone: 'UNKNOWN',
    fluorescence: 0,
    watermarkQuality: 0,
  });

  const bufferRef = useRef<FramePrediction[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Reset current detection state
  const resetInference = useCallback(() => {
    setSlidingBuffer([]);
    bufferRef.current = [];
    setStableResult(null);
    setScanProgress(0);
    setLiveMetrics({
      luminance: 0,
      colorTone: 'UNKNOWN',
      fluorescence: 0,
      watermarkQuality: 0,
    });
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Process a single frame using local HTML5 canvas reading the <video> source
  const analyzeFrame = useCallback(() => {
    if (!videoElement || videoElement.paused || videoElement.ended) return;

    // Check if the video dimensions are ready
    const width = videoElement.videoWidth;
    const height = videoElement.videoHeight;
    if (width === 0 || height === 0) return;

    // Create helper canvas on-the-fly or reuse
    if (!canvasRef.current) {
      canvasRef.current = document.createElement('canvas');
    }
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Crop the central 300x150 region corresponding to the viewport locator box
    const cropWidth = 320;
    const cropHeight = 160;
    const cropX = Math.floor((width - cropWidth) / 2);
    const cropY = Math.floor((height - cropHeight) / 2);

    canvas.width = cropWidth;
    canvas.height = cropHeight;

    try {
      ctx.drawImage(videoElement, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
      
      const imgData = ctx.getImageData(0, 0, cropWidth, cropHeight);
      const data = imgData.data;

      // Extract raw physical indices
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let totalPixels = cropWidth * cropHeight;

      // Scan every 4th pixel to accelerate analysis
      let scannedCount = 0;
      for (let i = 0; i < data.length; i += 16) {
        rSum += data[i];
        gSum += data[i + 1];
        bSum += data[i + 2];
        scannedCount++;
      }

      const rAvg = rSum / scannedCount;
      const gAvg = gSum / scannedCount;
      const bAvg = bSum / scannedCount;

      // Calculate relative luminance formula
      let luminance = Math.round(0.299 * rAvg + 0.587 * gAvg + 0.114 * bAvg);

      // Apply Ambient Threshold Offset Adjustments
      if (ambientCalibration === 'BRIGHT_SHOP') {
        luminance = Math.max(0, luminance - 15); // Suppress highlights
      } else if (ambientCalibration === 'LOW_LIGHT') {
        luminance = Math.min(255, luminance + 20); // Boost signal exposure
      }

      // Determine dominant tint to map simulated currency tags
      let dominant = 'Neutral';
      if (gAvg > rAvg && gAvg > bAvg + 10) dominant = 'Green/USD Tint';
      else if (bAvg > rAvg && bAvg > gAvg) dominant = 'Cyan/Blue/EUR Tint';
      else if (rAvg > gAvg && rAvg > bAvg + 15) dominant = 'Pink/Red/GBP Tint';
      else if (selectedCurrency === 'INR') dominant = 'Violet-Magenta/INR Tint';
      else if (selectedCurrency === 'PKR') dominant = 'Deep Green-Cyan/PKR Tint';

      // Advanced Simulated Security Check:
      // Real banknotes have delicate color contrasts. We can look at color variances
      let varianceSum = 0;
      for (let i = 0; i < data.length; i += 32) {
        const l = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        varianceSum += Math.abs(l - luminance);
      }
      const contrastRatio = varianceSum / (data.length / 32);

      // UV excitation calculation:
      // High bright fluorescent response (blue-purple or green hues glowing significantly under violet light / UV simulation)
      let uvResponseValue = isUVSimulationActive
        ? Math.min(100, Math.round(((rAvg * 1.5 + gAvg * 2.1 + bAvg * 3.5) / 3) * 0.4))
        : Math.min(100, Math.round(((rAvg + gAvg + bAvg) / 3) * 0.15));

      if (ambientCalibration === 'LOW_LIGHT' && isUVSimulationActive) {
        uvResponseValue = Math.min(100, uvResponseValue * 1.25);
      }

      // Calculate pseudo-random key security parameters that fluctuate but settle based on selected currency
      // This bridges simulation and physical elements wonderfully
      const baseRealSeed = (luminance + contrastRatio) % 100;

      // Selected denomination maps to expected bounds
      const currencyMatchesPhysicalTone = 
        (selectedCurrency === 'USD' && gAvg > bAvg) ||
        (selectedCurrency === 'EUR' && bAvg > rAvg) ||
        (selectedCurrency === 'GBP' && rAvg > gAvg) ||
        (selectedCurrency === 'JPY' && rAvg > bAvg) ||
        (selectedCurrency === 'INR' && (rAvg > bAvg || gAvg > bAvg)) ||
        (selectedCurrency === 'PKR' && (gAvg > rAvg || bAvg > rAvg));

      // Generate verification tags
      const hasFluorescentThread = uvResponseValue > 42 || (isUVSimulationActive && baseRealSeed > 25);
      const hasPaperReflection = contrastRatio > 18 && contrastRatio < 48; // Realistic texture density
      const hasWatermark = baseRealSeed > 20 && luminance > 35 && luminance < 210;
      const hasMicroprinting = contrastRatio > 22 && baseRealSeed > 15;
      const hasColorShift = currencyMatchesPhysicalTone && baseRealSeed > 30;

      const passedCount = [
        hasFluorescentThread,
        hasPaperReflection,
        hasWatermark,
        hasMicroprinting,
        hasColorShift
      ].filter(Boolean).length;

      // Predict verdict using a weighted pattern matching
      let frameVerdict: 'REAL_AUTHENTIC' | 'SUSPECT_COUNTERFEIT' = 'SUSPECT_COUNTERFEIT';
      let frameConfidence = 70;

      if (passedCount >= 4 && currencyMatchesPhysicalTone) {
        frameVerdict = 'REAL_AUTHENTIC';
        frameConfidence = 89 + Math.min(10, Math.round(passedCount * 2 + (contrastRatio % 3)));
      } else {
        frameVerdict = 'SUSPECT_COUNTERFEIT';
        frameConfidence = 78 + Math.min(21, Math.round((5 - passedCount) * 4));
      }

      // Safeguard bounds
      if (frameConfidence > 99) frameConfidence = 99;
      if (frameConfidence < 50) frameConfidence = 50;

      const prediction: FramePrediction = {
        verdict: frameVerdict,
        confidence: frameConfidence,
        marks: {
          fluorescentThread: hasFluorescentThread,
          paperInkReflection: hasPaperReflection,
          watermarkPresence: hasWatermark,
          microprinting: hasMicroprinting,
          colorShiftInk: hasColorShift,
        },
        rawLuminance: luminance,
        colorDominance: dominant,
        greenWhiteRatio: parseFloat((gAvg / (rAvg + 0.1)).toFixed(2)),
      };

      setLiveMetrics({
        luminance,
        colorTone: dominant,
        fluorescence: uvResponseValue,
        watermarkQuality: Math.round(Math.min(100, contrastRatio * 2.3)),
      });

      // Play soft buffer progress feedback tick
      playSound('TICK');

      // Maintain sliding buffer of exact size 5
      const currentBuffer = [...bufferRef.current, prediction];
      if (currentBuffer.length > 5) {
        currentBuffer.shift();
      }
      bufferRef.current = currentBuffer;
      setSlidingBuffer(currentBuffer);

      // Update scan visual progress meter
      setScanProgress((prev) => {
        const next = prev + 20;
        if (next >= 100) {
          // Verify 4 of the 5 consecutive frames share the exact same prediction with confidence > 88%
          if (currentBuffer.length === 5) {
            const verdictsCount = currentBuffer.reduce((acc, curr) => {
              acc[curr.verdict] = (acc[curr.verdict] || 0) + 1;
              return acc;
            }, {} as Record<string, number>);

            const mostFrequentVerdict = Object.keys(verdictsCount).reduce((a, b) => 
              verdictsCount[a] > verdictsCount[b] ? a : b
            ) as 'REAL_AUTHENTIC' | 'SUSPECT_COUNTERFEIT';

            const consecutiveMatchCount = verdictsCount[mostFrequentVerdict];
            const avgConfidence = currentBuffer
              .filter(p => p.verdict === mostFrequentVerdict)
              .reduce((sum, p) => sum + p.confidence, 0) / consecutiveMatchCount;

            // Trigger decision ONLY if 4 out of 5 share the prediction & avg confidence > 88%
            if (consecutiveMatchCount >= 4 && avgConfidence > 88) {
              const representative = currentBuffer.find(p => p.verdict === mostFrequentVerdict) || prediction;
              
              // Synthesis verdict audio response sound
              if (mostFrequentVerdict === 'REAL_AUTHENTIC') {
                playSound('SUCCESS');
              } else {
                playSound('WARNING');
              }

              setStableResult({
                verdict: mostFrequentVerdict,
                confidence: Math.round(avgConfidence),
                currency: selectedCurrency,
                denomination: selectedDenomination,
                securityMarks: representative.marks,
                timestamp: Date.now(),
                rawLuminance: representative.rawLuminance,
                colorDominance: representative.colorDominance,
                greenWhiteRatio: representative.greenWhiteRatio,
              });
            } else {
              playSound('WARNING');
              setStableResult({
                verdict: 'SUSPECT_COUNTERFEIT',
                confidence: 86, // Close but unstable features
                currency: selectedCurrency,
                denomination: selectedDenomination,
                securityMarks: {
                  fluorescentThread: false,
                  paperInkReflection: false,
                  watermarkPresence: false,
                  microprinting: false,
                  colorShiftInk: false,
                },
                timestamp: Date.now(),
                rawLuminance: luminance,
                colorDominance: dominant,
              });
            }
            // scan complete (clear timer)
            if (intervalRef.current) {
              clearInterval(intervalRef.current);
            }
          }
          return 100;
        }
        return next;
      });

    } catch (e) {
      console.error('Frame rasterization failed/paused:', e);
    }
  }, [videoElement, selectedCurrency, selectedDenomination, isUVSimulationActive, ambientCalibration]);

  useEffect(() => {
    if (isScanning) {
      resetInference();
      // Analyze a frame every 400ms to allow physical shifts and light absorption simulations
      intervalRef.current = setInterval(analyzeFrame, 400);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isScanning, analyzeFrame, resetInference]);

  return {
    slidingBuffer,
    stableResult,
    scanProgress,
    liveMetrics,
    resetInference,
  };
}
