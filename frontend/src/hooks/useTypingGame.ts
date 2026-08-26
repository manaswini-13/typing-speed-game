import { useState, useEffect, useRef, useCallback } from 'react';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export function useTypingGame(onError?: () => void) {
  const [targetSequence, setTargetSequence] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [status, setStatus] = useState<'IDLE' | 'PLAYING' | 'FINISHED'>('IDLE');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [penalties, setPenalties] = useState(0);
  const [totalKeyPresses, setTotalKeyPresses] = useState(0);
  const [hasError, setHasError] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const generateSequence = useCallback(() => {
    const chars: string[] = [];
    for (let i = 0; i < 20; i++) {
      chars.push(ALPHABET[Math.floor(Math.random() * ALPHABET.length)]);
    }
    return chars;
  }, []);

  const keepFocused = useCallback(() => {
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA') && active !== inputRef.current) {
      return;
    }
    if (inputRef.current) {
      inputRef.current.focus();
    }
  }, []);

  const startGame = useCallback(() => {
    setTargetSequence(generateSequence());
    setCurrentIndex(0);
    setPenalties(0);
    setTotalKeyPresses(0);
    setElapsedTime(0);
    setStartTime(null);
    setStatus('IDLE');
    setHasError(false);
    setTimeout(keepFocused, 50);
  }, [generateSequence, keepFocused]);

  useEffect(() => {
    startGame();
  }, [startGame]);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (status === 'PLAYING' && startTime) {
      interval = setInterval(() => {
        setElapsedTime((Date.now() - startTime) / 1000);
      }, 50);
    }
    return () => clearInterval(interval);
  }, [status, startTime]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const active = document.activeElement;
    if (active && active !== inputRef.current && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) {
      return;
    }

    const key = e.key.toUpperCase();
    if (key.length !== 1 || key < 'A' || key > 'Z') return;

    if (status === 'IDLE') {
      setStatus('PLAYING');
      setStartTime(Date.now());
    }

    setTotalKeyPresses((prev) => prev + 1);

    if (key === targetSequence[currentIndex]) {
      setHasError(false);
      const nextIndex = currentIndex + 1;
      if (nextIndex >= 20) {
        setStatus('FINISHED');
        setCurrentIndex(20);
      } else {
        setCurrentIndex(nextIndex);
      }
    } else {
      // Execute error callback instantly before React state batching
      if (onError) {
        onError();
      }
      setPenalties((prev) => prev + 1);
      setHasError(true);
      setTimeout(() => setHasError(false), 200);
    }
  };

  const totalScore = parseFloat((elapsedTime + penalties * 0.5).toFixed(2));
  const accuracy = totalKeyPresses > 0 
    ? parseFloat(((20 / totalKeyPresses) * 100).toFixed(1)) 
    : 100;

  return {
    targetSequence,
    currentIndex,
    status,
    elapsedTime: parseFloat(elapsedTime.toFixed(2)),
    penalties,
    totalScore,
    accuracy,
    hasError,
    inputRef,
    handleKeyDown,
    keepFocused,
    startGame,
  };
}