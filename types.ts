export interface Point {
  x: number;
  y: number;
}

export interface PathLayer {
  id: string;
  points: Point[];
  d: string;
  color: string;
  width: number;
  length: number; // The total length of the path in pixels (for animation)
}

export interface AppConfig {
  strokeWidth: number;
  strokeColor: string;
  isSmooth: boolean; // true for smooth curves, false for sharp/raw lines
  animationDuration: number; // seconds per path or total? Let's do speed multiplier
  showGrid: boolean;
}