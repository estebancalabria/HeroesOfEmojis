export type TerrainId =
  | "grass"
  | "dirt"
  | "snow"
  | "swamp"
  | "lava"
  | "desert"
  | "sea";

export type TileContentKind =
  | "none"
  | "decoration"
  | "obstacle"
  | "interactive"
  | "structure";

export interface TileType {
  name: TerrainId;
  label: string;
  color: string;
  movementCost: number;
  transitable: boolean;
  requiresBoat: boolean;
}

export const TileTypes = {
  GRASS: {
    name: "grass",
    label: "Hierba",
    color: "#648449",
    movementCost: 1,
    transitable: true,
    requiresBoat: false,
  } as TileType,
  DIRT: {
    name: "dirt",
    label: "Tierra",
    color: "#8d7252",
    movementCost: 1,
    transitable: true,
    requiresBoat: false,
  } as TileType,
  SNOW: {
    name: "snow",
    label: "Nieve",
    color: "#cfdad9",
    movementCost: 1.5,
    transitable: true,
    requiresBoat: false,
  } as TileType,
  SWAMP: {
    name: "swamp",
    label: "Pantano",
    color: "#667052",
    movementCost: 1.5,
    transitable: true,
    requiresBoat: false,
  } as TileType,
  LAVA: {
    name: "lava",
    label: "Lava",
    color: "#4b3030",
    movementCost: 1,
    transitable: true,
    requiresBoat: false,
  } as TileType,
  DESERT: {
    name: "desert",
    label: "Desierto",
    color: "#bba675",
    movementCost: 2,
    transitable: true,
    requiresBoat: false,
  } as TileType,
  SEA: {
    name: "sea",
    label: "Mar",
    color: "#367e8c",
    movementCost: Infinity,
    transitable: false,
    requiresBoat: true,
  } as TileType,
} as const;

export class TileModel {
  x: number;
  y: number;
  type: TileType;
  emoji: string | null;
  groupId?: string;
  contentKind: TileContentKind;

  constructor(
    x: number,
    y: number,
    type: TileType,
    emoji: string | null = null,
    groupId?: string,
    contentKind?: TileContentKind,
  ) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.emoji = emoji;
    this.groupId = groupId;
    this.contentKind = contentKind ?? (emoji ? "obstacle" : "none");
  }

  get isDecoration(): boolean {
    return this.contentKind === "decoration";
  }

  get isObstacle(): boolean {
    return this.contentKind === "obstacle" || this.contentKind === "structure";
  }

  get transitable(): boolean {
    return this.type.transitable && !this.isObstacle;
  }

  get movementCost(): number {
    return this.transitable ? this.type.movementCost : Infinity;
  }

  get color(): string {
    return this.type.color;
  }

  setContent(emoji: string | null, kind: TileContentKind, groupId?: string): void {
    this.emoji = emoji;
    this.contentKind = kind;
    this.groupId = groupId;
  }
}
