import { TileModel, TileType, TileTypes } from "./tile.model.js";
import { PointModel } from "./point.model.js";

export type PathResult = {
  points: PointModel[];
  cost: number;
};

type MovementCost = (tile: TileModel) => number;

const DIRECTIONS: PointModel[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
];

export class BoardModel {
  width: number;
  height: number;
  tiles: TileModel[][];

  constructor(width: number, height: number, defaultType: TileType = TileTypes.GRASS) {
    this.width = width;
    this.height = height;
    this.tiles = [];

    for (let y = 0; y < height; y++) {
      const row: TileModel[] = [];
      for (let x = 0; x < width; x++) {
        row.push(new TileModel(x, y, defaultType));
      }
      this.tiles.push(row);
    }
  }

  get(x: number, y: number): TileModel | null {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return null;
    return this.tiles[y][x];
  }

  getNeighbors(tile: TileModel): TileModel[] {
    const directions = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    return directions
      .map(([dx, dy]) => this.get(tile.x + dx, tile.y + dy))
      .filter((neighbor): neighbor is TileModel => neighbor !== null);
  }

  flatten(): TileModel[] {
    return this.tiles.flat();
  }

  print(): void {
    const rows = this.tiles.map(row =>
      row.map(tile => tile.emoji ? tile.emoji : "⬜").join("")
    );
    console.log(rows.join("\n"));
  }

  getTransitableMatrix(): boolean[][] {
    return this.tiles.map(row => row.map(tile => tile.transitable));
  }

  getMovementCostMatrix(): number[][] {
    return this.tiles.map(row => row.map(tile => tile.movementCost));
  }

  findPath(start: PointModel, goal: PointModel, movementCost: MovementCost = tile => tile.movementCost): PathResult | null {
    const startTile = this.get(start.x, start.y);
    const goalTile = this.get(goal.x, goal.y);
    if (!startTile || !goalTile || !Number.isFinite(movementCost(goalTile))) return null;
    if (start.x === goal.x && start.y === goal.y) return { points: [start], cost: 0 };

    const key = (point: PointModel): string => `${point.x},${point.y}`;
    const heuristic = (point: PointModel): number =>
      Math.max(Math.abs(point.x - goal.x), Math.abs(point.y - goal.y));
    const cameFrom = new Map<string, string>();
    const gScore = Array.from({ length: this.height }, () =>
      Array<number>(this.width).fill(Infinity)
    );
    const fScore = Array.from({ length: this.height }, () =>
      Array<number>(this.width).fill(Infinity)
    );
    const openSet: PointModel[] = [start];

    gScore[start.y][start.x] = 0;
    fScore[start.y][start.x] = heuristic(start);

    const canEnter = (x: number, y: number): boolean => {
      const tile = this.get(x, y);
      if (!tile) return false;
      const cost = movementCost(tile);
      return Number.isFinite(cost) && cost >= 0;
    };

    const canMoveDiagonal = (current: PointModel, next: PointModel): boolean => {
      const dx = next.x - current.x;
      const dy = next.y - current.y;
      if (Math.abs(dx) !== 1 || Math.abs(dy) !== 1) return true;
      return canEnter(current.x + dx, current.y) && canEnter(current.x, current.y + dy);
    };

    while (openSet.length > 0) {
      openSet.sort((a, b) => {
        const scoreDifference = fScore[a.y][a.x] - fScore[b.y][b.x];
        if (scoreDifference !== 0) return scoreDifference;
        const gDifference = gScore[a.y][a.x] - gScore[b.y][b.x];
        if (gDifference !== 0) return gDifference;
        return a.y - b.y || a.x - b.x;
      });
      const current = openSet.shift()!;

      if (current.x === goal.x && current.y === goal.y) {
        const points: PointModel[] = [];
        let currentKey = key(current);
        while (currentKey !== key(start)) {
          const [x, y] = currentKey.split(",").map(Number);
          points.push({ x, y });
          const previous = cameFrom.get(currentKey);
          if (!previous) return null;
          currentKey = previous;
        }
        points.push({ x: start.x, y: start.y });
        points.reverse();
        return { points, cost: gScore[current.y][current.x] };
      }

      for (const direction of DIRECTIONS) {
        const next = {
          x: current.x + direction.x,
          y: current.y + direction.y,
        };
        if (!canEnter(next.x, next.y) || !canMoveDiagonal(current, next)) continue;

        const tile = this.get(next.x, next.y)!;
        const tentativeCost = gScore[current.y][current.x] + movementCost(tile);
        if (tentativeCost >= gScore[next.y][next.x]) continue;

        cameFrom.set(key(next), key(current));
        gScore[next.y][next.x] = tentativeCost;
        fScore[next.y][next.x] = tentativeCost + heuristic(next);
        if (!openSet.some(point => point.x === next.x && point.y === next.y)) {
          openSet.push(next);
        }
      }
    }

    return null;
  }

  aStar(grid: boolean[][], start: PointModel, goal: PointModel): PointModel[] | null {
    const result = this.findPath(start, goal, tile => {
      if (!grid[tile.y]?.[tile.x]) return Infinity;
      return 1;
    });
    return result?.points ?? null;
  }
}
