import type { PointModel } from "./point.model.js";

export class Hero {
  id: string;
  name: string;
  emoji: string;
  position: PointModel;
  movementPoints: number;
  readonly movementPointsPerTurn: number;

  constructor({
    id,
    name,
    emoji,
    position,
    movementPoints = 0,
  }: {
    id: string;
    name: string;
    emoji: string;
    position: PointModel;
    movementPoints?: number;
  }) {
    this.id = id;
    this.name = name;
    this.emoji = emoji;
    this.position = position;
    this.movementPoints = movementPoints;
    this.movementPointsPerTurn = movementPoints;
  }

  moveTo(position: PointModel): void {
    this.position = position;
  }

  canSpend(cost: number): boolean {
    return this.movementPoints >= cost;
  }

  spend(cost: number): void {
    if (cost < 0) return;
    this.movementPoints = Math.max(0, this.movementPoints - cost);
  }

  refill(points: number): void {
    if (points < 0) return;
    this.movementPoints += points;
  }

  startNextTurn(): void {
    this.movementPoints = this.movementPointsPerTurn;
  }
}
