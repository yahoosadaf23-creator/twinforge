import type { ObstacleEntity, Vec3 } from '@twinforge/shared-types';

const GRID_MIN_X = -20;
const GRID_MAX_X = 20;
const GRID_MIN_Z = -14;
const GRID_MAX_Z = 14;
const CELL_SIZE = 2;

const COLS = Math.floor((GRID_MAX_X - GRID_MIN_X) / CELL_SIZE) + 1; // 21
const ROWS = Math.floor((GRID_MAX_Z - GRID_MIN_Z) / CELL_SIZE) + 1; // 15

interface GridCoord {
  col: number;
  row: number;
}

function worldToGrid(pos: Vec3): GridCoord {
  const col = Math.max(0, Math.min(COLS - 1, Math.round((pos.x - GRID_MIN_X) / CELL_SIZE)));
  const row = Math.max(0, Math.min(ROWS - 1, Math.round((pos.z - GRID_MIN_Z) / CELL_SIZE)));
  return { col, row };
}

function gridToWorld(coord: GridCoord): Vec3 {
  return {
    x: GRID_MIN_X + coord.col * CELL_SIZE,
    y: 0,
    z: GRID_MIN_Z + coord.row * CELL_SIZE,
  };
}

function coordKey(c: GridCoord): string {
  return `${c.col},${c.row}`;
}

/**
 * Static warehouse equipment footprints that the AGV truck must avoid.
 */
function isStaticBlocked(wx: number, wz: number): boolean {
  // Box generator + conveyor + loader + staging dock
  if (wx >= -15.5 && wx <= 5.8 && wz >= -10.4 && wz <= -7.4) return true;
  // Rejection bay behind scanner
  if (wx >= -6.8 && wx <= -3.5 && wz >= -14.0 && wz <= -11.2) return true;
  // Factory control booth
  if (wx >= -17.0 && wx <= -12.0 && wz >= -2.5 && wz <= 3.5) return true;
  // Charging station power cabinet (pad at x=-11.9, z=8.5 remains open)
  if (wx >= -16.2 && wx <= -13.4 && wz >= 7.0 && wz <= 10.2) return true;
  // Red, Blue, Green storage zone racks (east side)
  if (wx >= 13.0 && wz >= -12.5 && wz <= 9.5) return true;
  // Yellow storage zone rack (south side)
  if (wx >= 1.5 && wx <= 7.5 && wz >= 7.6 && wz <= 12.5) return true;

  return false;
}

function isDynamicObstacleBlocked(wx: number, wz: number, obstacles: ObstacleEntity[]): boolean {
  for (const obs of obstacles) {
    if (!obs.active) continue;
    if (Math.hypot(wx - obs.position.x, wz - obs.position.z) <= 1.65) {
      return true;
    }
  }
  return false;
}

function isCellWalkable(col: number, row: number, obstacles: ObstacleEntity[]): boolean {
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
  const w = gridToWorld({ col, row });
  return !isStaticBlocked(w.x, w.z) && !isDynamicObstacleBlocked(w.x, w.z, obstacles);
}

function findNearestWalkable(start: GridCoord, obstacles: ObstacleEntity[]): GridCoord | null {
  if (isCellWalkable(start.col, start.row, obstacles)) return start;

  for (let radius = 1; radius <= 4; radius++) {
    let best: GridCoord | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let dc = -radius; dc <= radius; dc++) {
      for (let dr = -radius; dr <= radius; dr++) {
        const c = start.col + dc;
        const r = start.row + dr;
        if (isCellWalkable(c, r, obstacles)) {
          const d = Math.hypot(dc, dr);
          if (d < bestDist) {
            bestDist = d;
            best = { col: c, row: r };
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

/**
 * Simplifies collinear grid waypoints so the AGV drives clean straight aisles.
 */
function simplifyWaypoints(points: Vec3[]): Vec3[] {
  if (points.length <= 2) return points;
  const out: Vec3[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx1 = Math.sign(curr.x - prev.x);
    const dz1 = Math.sign(curr.z - prev.z);
    const dx2 = Math.sign(next.x - curr.x);
    const dz2 = Math.sign(next.z - curr.z);
    if (dx1 !== dx2 || dz1 !== dz2) {
      out.push(curr);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export interface AStarPathResult {
  reachable: boolean;
  path: Vec3[];
}

/**
 * Computes a collision-free A* path across the 2m warehouse navigation grid.
 */
export function calculateAStarPath(
  fromWorld: Vec3,
  toWorld: Vec3,
  obstacles: ObstacleEntity[]
): AStarPathResult {
  const startRaw = worldToGrid(fromWorld);
  const goalRaw = worldToGrid(toWorld);

  const start = findNearestWalkable(startRaw, obstacles);
  const goal = findNearestWalkable(goalRaw, obstacles);

  if (!start || !goal) {
    return { reachable: false, path: [] };
  }

  const startKey = coordKey(start);
  const goalKey = coordKey(goal);

  if (startKey === goalKey) {
    return { reachable: true, path: [{ x: toWorld.x, y: 0, z: toWorld.z }] };
  }

  const openSet = new Map<string, GridCoord>([[startKey, start]]);
  const cameFrom = new Map<string, GridCoord>();
  const gScore = new Map<string, number>([[startKey, 0]]);
  const fScore = new Map<string, number>([
    [startKey, Math.abs(goal.col - start.col) + Math.abs(goal.row - start.row)],
  ]);

  const dirs: Array<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (openSet.size > 0) {
    let currentKey = '';
    let current: GridCoord | null = null;
    let lowestF = Number.POSITIVE_INFINITY;

    for (const [key, coord] of openSet.entries()) {
      const f = fScore.get(key) ?? Number.POSITIVE_INFINITY;
      if (f < lowestF) {
        lowestF = f;
        currentKey = key;
        current = coord;
      }
    }

    if (!current) break;

    if (currentKey === goalKey) {
      const gridPath: GridCoord[] = [current];
      let traceKey = currentKey;
      while (cameFrom.has(traceKey)) {
        const parent = cameFrom.get(traceKey)!;
        gridPath.unshift(parent);
        traceKey = coordKey(parent);
      }

      const worldWaypoints = gridPath.map(gridToWorld);
      // Keep snapped start cell when truck is >0.3m off-center so it doesn't cut corners diagonally,
      // and finish at exact target coordinate.
      if (
        worldWaypoints.length > 1 &&
        Math.hypot(worldWaypoints[0].x - fromWorld.x, worldWaypoints[0].z - fromWorld.z) < 0.35
      ) {
        worldWaypoints.shift();
      }
      worldWaypoints[worldWaypoints.length - 1] = { x: toWorld.x, y: 0, z: toWorld.z };

      return {
        reachable: true,
        path: simplifyWaypoints(worldWaypoints),
      };
    }

    openSet.delete(currentKey);

    for (const [dc, dr] of dirs) {
      const neighbor: GridCoord = { col: current.col + dc, row: current.row + dr };
      if (!isCellWalkable(neighbor.col, neighbor.row, obstacles)) continue;

      const neighborKey = coordKey(neighbor);
      const tentativeG = (gScore.get(currentKey) ?? Number.POSITIVE_INFINITY) + 1;

      if (tentativeG < (gScore.get(neighborKey) ?? Number.POSITIVE_INFINITY)) {
        cameFrom.set(neighborKey, current);
        gScore.set(neighborKey, tentativeG);
        const h = Math.abs(goal.col - neighbor.col) + Math.abs(goal.row - neighbor.row);
        fScore.set(neighborKey, tentativeG + h);
        openSet.set(neighborKey, neighbor);
      }
    }
  }

  return { reachable: false, path: [] };
}

/**
 * Checks whether any segment along the remaining truck route intersects an active obstacle.
 */
export function isRouteBlockedByObstacle(
  currentPos: Vec3,
  route: Vec3[],
  obstacles: ObstacleEntity[]
): boolean {
  const activeObstacles = obstacles.filter((o) => o.active);
  if (activeObstacles.length === 0 || route.length === 0) return false;

  const points = [currentPos, ...route];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(segLen / 0.5));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = a.x + (b.x - a.x) * t;
      const pz = a.z + (b.z - a.z) * t;
      for (const obs of activeObstacles) {
        if (Math.hypot(px - obs.position.x, pz - obs.position.z) <= 1.6) {
          return true;
        }
      }
    }
  }
  return false;
}
