"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ResponsiveContainer } from "recharts";

interface SafeChartContainerProps {
  height?: number;
  minWidth?: number;
  children: ReactNode;
}

export function SafeChartContainer({
  height = 280,
  minWidth = 0,
  children,
}: SafeChartContainerProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const checkSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setReady(true);
      }
    };

    checkSize();
    const observer = new ResizeObserver(checkSize);
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={wrapperRef}
      style={{ height, minHeight: height }}
      className="w-full min-w-0"
    >
      {ready ? (
        <ResponsiveContainer
          width="100%"
          height="100%"
          minWidth={minWidth}
          minHeight={height}
        >
          {children}
        </ResponsiveContainer>
      ) : null}
    </div>
  );
}
