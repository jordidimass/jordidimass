'use client';

import { createContext, useContext, useEffect, useState } from 'react';

interface MotionContextValue {
  motionEnabled: boolean;
  toggleMotion: () => void;
}

const MotionContext = createContext<MotionContextValue>({
  motionEnabled: true,
  toggleMotion: () => {},
});

export function useMotionContext() {
  return useContext(MotionContext);
}

function readMotionEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  // The inline script in layout.tsx already set data-motion before React hydrated
  return document.documentElement.getAttribute('data-motion') !== 'off';
}

function applySkip(skipped: boolean) {
  void import('@/lib/motionRuntime').then(({ setMotionSkipped }) => {
    setMotionSkipped(skipped);
  });
}

export default function MotionProvider({ children }: { children: React.ReactNode }) {
  // Sync read on client — avoids the async useEffect gap where animations flash
  const [motionEnabled, setMotionEnabled] = useState(readMotionEnabled);

  useEffect(() => {
    document.documentElement.setAttribute('data-motion', motionEnabled ? 'on' : 'off');
  }, [motionEnabled]);

  const toggleMotion = () => {
    setMotionEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('jd-motion', String(next));
      document.documentElement.setAttribute('data-motion', next ? 'on' : 'off');
      applySkip(!next);
      return next;
    });
  };

  return (
    <MotionContext.Provider value={{ motionEnabled, toggleMotion }}>
      {children}
    </MotionContext.Provider>
  );
}
