import * as d3 from 'd3';
import { Point } from '../types';

// Calculate distance between two points
export const distance = (p1: Point, p2: Point): number => {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
};

// Generate a smooth SVG path data string from points
export const generateSmoothPath = (points: Point[], isSmooth: boolean = true): string => {
  if (!points || points.length === 0) return '';
  
  // Handle single point (dot)
  if (points.length === 1) {
    const p = points[0];
    // A zero-length line with round caps (if set in CSS/Attr) will render a dot
    return `M${p.x},${p.y} L${p.x},${p.y}`;
  }

  const lineGenerator = d3.line<Point>()
    .x(p => p.x)
    .y(p => p.y);

  if (isSmooth) {
    // "Artistic" Smooth Mode (Basis Spline)
    // This aggressively smooths out jitter but approximates the points.
    // It gives a very nice "signature" feel.
    lineGenerator.curve(d3.curveBasis);

    // B-Splines don't pass through the control points (except start/end if duplicated).
    // To make it feel responsive and connected, we duplicate the start and end points.
    // This pulls the curve to the exact start and end of the stroke.
    return lineGenerator([points[0], ...points, points[points.length - 1]]) || '';
  } else {
    // Sharp/Raw Mode (Linear)
    // Connects every captured point directly. Good for technical sketches or detailed scribbles.
    lineGenerator.curve(d3.curveLinear);
    return lineGenerator(points) || '';
  }
};
