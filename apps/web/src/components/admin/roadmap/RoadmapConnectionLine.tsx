"use client";

import React, { memo } from "react";

interface RoadmapConnectionLineProps {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  isValid?: boolean;
  isAnimated?: boolean;
  isDirect?: boolean;
}

export const RoadmapConnectionLine = memo(function RoadmapConnectionLine({
  startX,
  startY,
  endX,
  endY,
  isValid = true,
  isAnimated = true,
}: RoadmapConnectionLineProps) {
  // Compute smooth cubic Bezier curve control points
  const deltaY = endY - startY;
  const curvature = Math.max(Math.abs(deltaY) * 0.5, 40);

  // Connection goes from bottom of source (startX, startY) to top of target (endX, endY)
  const c1X = startX;
  const c1Y = startY + curvature;
  const c2X = endX;
  const c2Y = endY - curvature;

  const pathData = `M ${startX} ${startY} C ${c1X} ${c1Y}, ${c2X} ${c2Y}, ${endX} ${endY}`;

  return (
    <g className="pointer-events-none group">
      {/* Background shadow path for contrast */}
      <path
        d={pathData}
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        className="text-background/80"
        strokeLinecap="round"
      />

      {/* Main connection curve */}
      <path
        d={pathData}
        fill="none"
        stroke={isValid ? "hsl(var(--primary))" : "#ef4444"}
        strokeWidth="3"
        strokeDasharray={isAnimated ? "6 6" : "none"}
        className={isAnimated ? "animate-pulse opacity-85 transition-colors" : "opacity-75"}
        strokeLinecap="round"
      />

      {/* Arrow / indicator marker at destination */}
      <circle
        cx={endX}
        cy={endY}
        r="4"
        className={isValid ? "fill-primary" : "fill-red-500"}
      />
    </g>
  );
});
