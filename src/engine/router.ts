import { COMPONENT_CATALOG } from '../data/componentCatalog';
import { Point, SchematicComponent, SchematicWire } from '../types/psoc';

export const GRID_SIZE = 16;

export function snapToGrid(val: number, step = GRID_SIZE): number {
  return Math.round(val / step) * step;
}

export function getPortPosition(
  comp: SchematicComponent,
  portId: string
): { x: number; y: number; side: 'left' | 'right' | 'top' | 'bottom' } | null {
  const def = COMPONENT_CATALOG[comp.type];
  if (!def) return null;
  const port = def.ports.find((p) => p.id === portId);
  if (!port) return null;
  return {
    x: comp.x + port.dx,
    y: comp.y + port.dy,
    side: port.side,
  };
}

/**
 * Ensures every segment between two consecutive points is strictly orthogonal (H or V).
 */
export function enforceOrthogonal(points: Point[]): Point[] {
  if (points.length < 2) return points;
  const result: Point[] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];

    if (prev.x === curr.x && prev.y === curr.y) {
      continue;
    }

    if (prev.x !== curr.x && prev.y !== curr.y) {
      // Insert orthogonal corner (horizontal first)
      const midX = snapToGrid((prev.x + curr.x) / 2, 8);
      if (i === 1 && points.length === 2) {
        // Z-bend for direct two-point connections when x differs
        result.push({ x: midX, y: prev.y });
        result.push({ x: midX, y: curr.y });
      } else {
        result.push({ x: curr.x, y: prev.y });
      }
    }
    result.push(curr);
  }

  // Deduplicate collinear intermediate points
  const clean: Point[] = [];
  for (let i = 0; i < result.length; i++) {
    const p = result[i];
    if (clean.length >= 2) {
      const a = clean[clean.length - 2];
      const b = clean[clean.length - 1];
      if ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y)) {
        clean[clean.length - 1] = p;
        continue;
      }
    }
    clean.push(p);
  }
  return clean;
}

export function buildWirePoints(
  wire: SchematicWire,
  compMap: Map<string, SchematicComponent>
): Point[] {
  const fromComp = compMap.get(wire.fromCompId);
  const toComp = compMap.get(wire.toCompId);
  if (!fromComp || !toComp) return [];

  const p1 = getPortPosition(fromComp, wire.fromPortId);
  const p2 = getPortPosition(toComp, wire.toPortId);
  if (!p1 || !p2) return [];

  const start: Point = { x: p1.x, y: p1.y };
  const end: Point = { x: p2.x, y: p2.y };

  if (wire.waypoints && wire.waypoints.length > 0) {
    return enforceOrthogonal([start, ...wire.waypoints, end]);
  }

  // Automatic smart orthogonal routing respecting port exit sides
  if (start.y === end.y && p1.side === 'right' && p2.side === 'left' && start.x < end.x) {
    return [start, end];
  }

  const stub = 24;
  const pts: Point[] = [start];

  const exitX =
    p1.side === 'right' ? start.x + stub : p1.side === 'left' ? start.x - stub : start.x;
  const exitY =
    p1.side === 'bottom' ? start.y + stub : p1.side === 'top' ? start.y - stub : start.y;

  const entryX =
    p2.side === 'left' ? end.x - stub : p2.side === 'right' ? end.x + stub : end.x;
  const entryY =
    p2.side === 'top' ? end.y - stub : p2.side === 'bottom' ? end.y + stub : end.y;

  if (p1.side === 'right' && p2.side === 'left') {
    if (start.x + 16 <= end.x) {
      const midX = snapToGrid((start.x + end.x) / 2, 8);
      pts.push({ x: midX, y: start.y }, { x: midX, y: end.y });
    } else {
      const routeY = snapToGrid((start.y + end.y) / 2 + 48, 8);
      pts.push({ x: exitX, y: start.y }, { x: exitX, y: routeY }, { x: entryX, y: routeY }, { x: entryX, y: end.y });
    }
  } else {
    pts.push({ x: exitX, y: exitY }, { x: entryX, y: exitY }, { x: entryX, y: entryY });
  }

  pts.push(end);
  return enforceOrthogonal(pts);
}

export function pointsToSvgPath(points: Point[]): string {
  if (points.length === 0) return '';
  return points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

function pointOnSegment(p: Point, a: Point, b: Point): boolean {
  if (a.x === b.x && p.x === a.x) {
    return p.y > Math.min(a.y, b.y) && p.y < Math.max(a.y, b.y);
  }
  if (a.y === b.y && p.y === a.y) {
    return p.x > Math.min(a.x, b.x) && p.x < Math.max(a.x, b.x);
  }
  return false;
}

/**
 * Finds solid T-junction dots where wire endpoints/bends meet another wire's segment
 * within the SAME electrical net (never between unrelated crossing nets).
 */
export function findJunctionDots(
  wires: SchematicWire[],
  compMap: Map<string, SchematicComponent>
): { x: number; y: number; color: string }[] {
  const polylines = wires.map((w) => ({
    wire: w,
    pts: buildWirePoints(w, compMap),
  }));

  // Group wires into connected electrical nets by shared endpoints (compId:portId)
  const parent = wires.map((_, idx) => idx);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const unite = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const portToWire = new Map<string, number>();
  wires.forEach((w, idx) => {
    const fromKey = `${w.fromCompId}:${w.fromPortId}`;
    const toKey = `${w.toCompId}:${w.toPortId}`;
    for (const key of [fromKey, toKey]) {
      const prev = portToWire.get(key);
      if (prev !== undefined) {
        unite(prev, idx);
      } else {
        portToWire.set(key, idx);
      }
    }
  });

  const seen = new Set<string>();
  const dots: { x: number; y: number; color: string }[] = [];

  for (let i = 0; i < polylines.length; i++) {
    const a = polylines[i];
    const netA = find(i);
    for (let j = 0; j < polylines.length; j++) {
      if (i === j || netA !== find(j)) continue;
      const b = polylines[j];
      // Check if any vertex of A lies strictly inside a segment of B on the same net
      for (const pt of a.pts) {
        for (let k = 0; k < b.pts.length - 1; k++) {
          if (pointOnSegment(pt, b.pts[k], b.pts[k + 1])) {
            const key = `${pt.x},${pt.y}`;
            if (!seen.has(key)) {
              seen.add(key);
              dots.push({
                x: pt.x,
                y: pt.y,
                color: getDomainWireColor(b.wire.domain),
              });
            }
          }
        }
      }
    }
  }

  return dots;
}

export function getDomainWireColor(domain: string): string {
  switch (domain) {
    case 'analog':
      return '#B45309'; // Copper / Brown
    case 'comms':
    case 'offchip':
      return '#2563EB'; // Technical Blue
    case 'interrupt':
      return '#DC2626'; // Alert Red
    case 'digital':
    default:
      return '#16A34A'; // Digital Green
  }
}
