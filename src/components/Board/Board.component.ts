import { BoardModel, type PathResult } from "../../models/board.model.js";
import { EmojisModel } from "../../models/emojis.model.js";
import { Hero } from "../../models/hero.model.js";
import type { PointModel } from "../../models/point.model.js";
import { TileModel, TileTypes } from "../../models/tile.model.js";
import { GameState } from "../../models/game-state.model.js";
import { GameComponent } from "../GameComponent.js";
import type { HeroComponent } from "../Hero/Hero.component.js";
import { enableDragScroll } from "./Board.drag-scroll.js";

export type TileClickPayload = {
  kind: "tile";
  tile: TileModel;
};

export type BoardView = {
  width: number;
  height: number;
  tileSize: number;
  tiles: ReadonlyArray<{
    x: number;
    y: number;
    type: string;
    label: string;
    color: string;
    movementCost: number;
    requiresBoat: boolean;
    transitable: boolean;
    emoji: string | null;
    contentKind: string;
    groupId: string | null;
  }>;
  hero: { id: string; name: string; emoji: string; x: number; y: number; movementPoints: number } | null;
  heroSelected: boolean;
  state: GameState;
  message: string;
  version: string;
};

const MIN_TILE_SIZE = 32;
const VISIBLE_TILES = 24;
const BOARD_WIDTH = 48;
const BOARD_HEIGHT = 40;
const CASTLE_GROUP_ID = "Player_1_Castle";
const CASTLE_START_X = 5;
const CASTLE_START_Y = 5;
const CASTLE_SIZE = 4;
const CASTLE_EMOJI = "🏰";
const HERO_TAG_NAME = "hero-component";
const HERO_STEP_DURATION_MS = 500;
const UI_VERSION = "2026-12-17.1";

export class BoardComponent extends GameComponent {
  private board: BoardModel;
  private arrowOverlay: HTMLElement | null = null;
  private selectionElement: HTMLElement | null = null;
  private pathHighlightTiles: HTMLElement[] = [];
  private hero: Hero | null = null;
  private heroElement: HeroComponent | null = null;
  private heroIsMoving = false;
  private tileSize = MIN_TILE_SIZE;
  private hasSized = false;
  private message = "Selecciona un héroe para trazar camino.";
  private retainedMessageState: GameState | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    super();
    this.board = new BoardModel(BOARD_WIDTH, BOARD_HEIGHT);
    this.initializeBoard();
    this.initializeHero();
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.render();

    const wrapper = this.querySelector("#board-wrapper") as HTMLElement | null;
    if (wrapper) {
      enableDragScroll(wrapper);
      this.resizeObserver = new ResizeObserver(() => this.resizeBoard());
      this.resizeObserver.observe(wrapper);
      this.resizeBoard();
    }

    this.updateGameState(this.controller.getState());
  }

  disconnectedCallback(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.dispatchEvent(new Event("adventure-detach"));
    super.disconnectedCallback();
  }

  getView(): BoardView {
    const hero = this.hero;
    return {
      width: this.board.width,
      height: this.board.height,
      tileSize: this.tileSize,
      tiles: this.board.flatten().map(tile => ({
        x: tile.x,
        y: tile.y,
        type: tile.type.name,
        label: tile.type.label,
        color: tile.color,
        movementCost: tile.type.movementCost,
        requiresBoat: tile.type.requiresBoat,
        transitable: tile.transitable,
        emoji: tile.emoji ?? null,
        contentKind: tile.contentKind,
        groupId: tile.groupId ?? null,
      })),
      hero: hero ? {
        id: hero.id,
        name: hero.name,
        emoji: hero.emoji,
        x: hero.position.x,
        y: hero.position.y,
        movementPoints: hero.movementPoints,
      } : null,
      heroSelected: hero ? this.controller.isHeroSelected(hero.id) : false,
      state: this.controller.getState(),
      message: this.message,
      version: UI_VERSION,
    };
  }

  getViewport(): HTMLElement | null {
    return this.querySelector("#board-wrapper");
  }

  selectHeroFromPanel(): void {
    if (this.hero) this.controller.selectHero(this.hero);
  }

  startNextTurnFromPanel(): void {
    this.controller.startNextTurn();
  }

  startNextTurn(): void {
    if (!this.hero || this.heroIsMoving) return;
    this.hero.startNextTurn();
    this.clearPath();
    this.clearTileSelection();
    this.retainedMessageState = GameState.Waiting;
    this.updatePathInfo(
      `Comienza un nuevo turno. Movimiento disponible: ${this.formatCost(this.hero.movementPoints)}.`
    );
  }

  beginInteraction(): void {
    this.retainedMessageState = null;
  }

  handleTileSelection(tile: TileModel): void {
    this.clearTileSelection();
    const element = this.findTileElement(tile.x, tile.y);
    if (!element) return;

    element.style.outline = "2px solid #ffd700";
    element.style.outlineOffset = "-2px";
    this.selectionElement = element;
  }

  showNoPath(start: PointModel, goal: PointModel): void {
    this.retainedMessageState = GameState.HeroSelected;
    const destination = this.board.get(goal.x, goal.y);
    const reason = destination?.type.requiresBoat
      ? "requiere un barco"
      : "no existe una ruta terrestre";
    this.updatePathInfo(`Sin camino a (${goal.x}, ${goal.y}): ${reason}.`);
  }

  showInsufficientMovement(required: number, available: number): void {
    this.retainedMessageState = GameState.HeroSelected;
    this.updatePathInfo(
      `Movimiento insuficiente: requiere ${this.formatCost(required)} y quedan ${this.formatCost(available)}.`
    );
  }

  clearTileSelection(): void {
    if (this.selectionElement) {
      this.selectionElement.style.outline = "";
      this.selectionElement.style.outlineOffset = "";
      this.selectionElement = null;
    }
  }

  calculatePath(start: PointModel, goal: PointModel): PathResult | null {
    return this.board.findPath(start, goal);
  }

  getAffordableRoute(route: PathResult, availableMovement: number): PathResult {
    const points = route.points.slice(0, 1);
    let cost = 0;

    for (let index = 1; index < route.points.length; index++) {
      const nextTile = this.board.get(route.points[index].x, route.points[index].y);
      if (!nextTile || cost + nextTile.movementCost > availableMovement) break;
      cost += nextTile.movementCost;
      points.push(route.points[index]);
    }

    return { points, cost };
  }

  renderPath(route: PathResult): void {
    const path = route.points;
    const availableMovement = this.hero?.movementPoints ?? 0;
    const container = this.querySelector("#board-container") as HTMLElement | null;
    if (!container) return;

    this.clearPath();

    const overlay = document.createElement("div");
    overlay.id = "arrows-overlay";
    overlay.style.position = "absolute";
    overlay.style.top = "0";
    overlay.style.left = "0";
    overlay.style.width = "100%";
    overlay.style.height = "100%";
    overlay.style.pointerEvents = "none";
    overlay.style.zIndex = "10";

    let accumulatedCost = 0;
    for (let i = 1; i < path.length; i++) {
      const prevPoint = path[i - 1];
      const currentPoint = path[i];
      const currentTile = this.board.get(currentPoint.x, currentPoint.y);
      if (!currentTile) break;
      accumulatedCost += currentTile.movementCost;
      const affordable = accumulatedCost <= availableMovement;

      const arrowTile = document.createElement("div");
      arrowTile.style.position = "absolute";
      arrowTile.style.width = `${100 / this.board.width}%`;
      arrowTile.style.height = `${100 / this.board.height}%`;
      arrowTile.style.left = `${prevPoint.x * 100 / this.board.width}%`;
      arrowTile.style.top = `${prevPoint.y * 100 / this.board.height}%`;
      arrowTile.style.display = "flex";
      arrowTile.style.alignItems = "center";
      arrowTile.style.justifyContent = "center";
      arrowTile.style.fontSize = "calc(var(--tile-size) * 0.55)";
      arrowTile.className = `route-arrow route-arrow--${affordable ? "valid" : "invalid"}`;
      arrowTile.style.fontFamily = "Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
      arrowTile.textContent = this.resolveDirection(prevPoint, currentPoint);

      overlay.appendChild(arrowTile);
    }

    container.appendChild(overlay);
    this.arrowOverlay = overlay;
    this.highlightPathTiles(route);
    if (route.cost <= availableMovement) {
      this.updatePathInfo(
        `Camino: ${Math.max(path.length - 1, 0)} pasos, costo ${this.formatCost(route.cost)}. ` +
        `Movimiento disponible: ${this.formatCost(availableMovement)}.`
      );
    } else {
      this.retainedMessageState = GameState.HeroSelected;
      this.updatePathInfo(
        `Destino: costo ${this.formatCost(route.cost)}; ${this.formatCost(availableMovement)} disponibles. ` +
        `Se avanzará hasta la última casilla verde.`
      );
    }
  }

  clearPath(): void {
    if (this.arrowOverlay) {
      this.arrowOverlay.remove();
      this.arrowOverlay = null;
    }

    if (this.pathHighlightTiles.length > 0) {
      for (const tile of this.pathHighlightTiles) {
        tile.classList.remove("tile--path");
        tile.classList.remove("tile--path-valid");
        tile.classList.remove("tile--path-invalid");
      }
      this.pathHighlightTiles = [];
    }
  }

  updateGameState(state: GameState): void {
    if (this.retainedMessageState !== state) {
      this.retainedMessageState = null;
      if (state === GameState.Waiting) {
        this.message = "Selecciona un héroe para trazar camino.";
      } else if (state === GameState.HeroSelected) {
        this.message = "Selecciona un destino para el héroe.";
      } else if (state === GameState.HeroMoving) {
        this.message = "El héroe está avanzando...";
      }
    }
    this.notifyView();
  }

  protected createClickPayload(event: Event): TileClickPayload | undefined {
    const target = event.target as HTMLElement | null;
    if (!target) return undefined;

    const tileElement = target.closest("[data-tile-x]") as HTMLElement | null;
    if (!tileElement) return undefined;

    const x = Number(tileElement.dataset.tileX);
    const y = Number(tileElement.dataset.tileY);

    const tile = this.board.get(x, y);
    if (!tile) return undefined;

    return { kind: "tile", tile };
  }

  private initializeBoard(): void {
    this.initializeRegions();
    this.board.get(0, 0)!.setContent("🌲", "obstacle");
    this.board.get(1, 0)!.setContent("🌲", "obstacle");

    for (const castle of [
      { x: CASTLE_START_X, y: CASTLE_START_Y, id: CASTLE_GROUP_ID },
      { x: 27, y: 27, id: "Castle_2" },
    ]) {
      for (let y = castle.y; y < castle.y + CASTLE_SIZE; y++) {
        for (let x = castle.x; x < castle.x + CASTLE_SIZE; x++) {
          this.board.get(x, y)!.setContent(CASTLE_EMOJI, "structure", castle.id);
        }
      }
    }

    const forestCenters: [number, number][] = [
      [2, 2], [13, 4], [28, 5], [3, 15],
      [15, 17], [26, 18], [7, 26], [19, 27],
      [11, 11], [31, 14], [23, 9], [35, 3],
    ];
    const treeOffsets: [number, number][] = [
      [-2, 0], [-1, -1], [-1, 0], [-1, 1], [0, -2], [0, -1],
      [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [2, 0],
    ];
    for (const [centerX, centerY] of forestCenters) {
      for (const [dx, dy] of treeOffsets) {
        const tile = this.board.get(centerX + dx, centerY + dy);
        if (tile && !tile.emoji && tile.type !== TileTypes.SEA && tile.type !== TileTypes.LAVA) {
          const tree = tile.type === TileTypes.SNOW ? "🌲" : "🌳";
          tile.setContent(tree, "obstacle");
        }
      }
    }

    this.addObstacles([
      [18, 2, "⛰️"], [19, 3, "🏔️"], [21, 2, "⛰️"], [28, 1, "🏔️"],
      [39, 6, "🌋"], [40, 7, "🪨"], [42, 10, "🪨"], [35, 13, "🌋"],
      [9, 32, "🌵"], [5, 35, "🪨"], [14, 31, "🌵"], [28, 34, "🪵"],
      [21, 35, "🪨"], [32, 31, "🪵"],
    ]);

    this.addDecorations([
      [3, 10, "🌼"], [4, 11, "🌼"], [9, 14, "🌿"], [12, 19, "🪨"],
      [16, 24, "🌿"], [22, 15, "🌾"], [30, 21, "🌼"],
      [13, 2, "❄️"], [24, 5, "❄️"], [3, 37, "🌾"], [11, 34, "🌵"],
      [20, 37, "🌿"], [25, 32, "🪷"], [37, 5, "💨"], [41, 14, "🌋"],
    ]);
  }

  private initializeRegions(): void {
    const inEllipse = (
      x: number,
      y: number,
      centerX: number,
      centerY: number,
      radiusX: number,
      radiusY: number,
    ): boolean =>
      ((x - centerX) / radiusX) ** 2 + ((y - centerY) / radiusY) ** 2 <= 1;

    for (const tile of this.board.flatten()) {
      const { x, y } = tile;
      tile.type = TileTypes.GRASS;

      const coldOuter = inEllipse(x, y, 18, 0, 25, 12);
      const coldCore = inEllipse(x, y, 18, -1, 22, 10);
      if (coldOuter) tile.type = TileTypes.DIRT;
      if (coldCore) tile.type = TileTypes.SNOW;

      const desertOuter = inEllipse(x, y, 3, 40, 18, 13);
      const desertCore = inEllipse(x, y, 2, 42, 14, 10);
      if (desertOuter) tile.type = TileTypes.DIRT;
      if (desertCore) tile.type = TileTypes.DESERT;

      const swampOuter = inEllipse(x, y, 25, 37, 13, 10);
      const swampCore = inEllipse(x, y, 25, 38, 10, 7.5);
      if (swampOuter) tile.type = TileTypes.DIRT;
      if (swampCore) tile.type = TileTypes.SWAMP;

      const volcanicOuter = inEllipse(x, y, 39, 8, 12, 10.5);
      const volcanicCore = inEllipse(x, y, 39, 8, 8.5, 7.5);
      if (volcanicOuter) tile.type = TileTypes.DIRT;
      if (volcanicCore) tile.type = TileTypes.LAVA;

      const coastX = Math.round(
        47 - Math.max(0, y - 7) * 0.42 + Math.sin(y * 0.7) * 1.25
      );
      if (x >= coastX) tile.type = TileTypes.SEA;
    }

    this.ensureGrassRegion(3, 3, 7, 10);
    this.ensureGrassRegion(25, 25, 6, 7);
    this.addTerrainCorridor(7, 9, 27, 31);
  }

  private ensureGrassRegion(
    startX: number,
    startY: number,
    width: number,
    height: number,
  ): void {
    for (let y = startY; y < startY + height; y++) {
      for (let x = startX; x < startX + width; x++) {
        const tile = this.board.get(x, y);
        if (tile) tile.type = TileTypes.GRASS;
      }
    }
  }

  private addTerrainCorridor(startX: number, startY: number, endX: number, endY: number): void {
    const steps = Math.max(Math.abs(endX - startX), Math.abs(endY - startY));
    for (let index = 0; index <= steps; index++) {
      const x = Math.round(startX + (endX - startX) * index / steps);
      const y = Math.round(startY + (endY - startY) * index / steps);
      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        for (let offsetX = -1; offsetX <= 1; offsetX++) {
          const tile = this.board.get(x + offsetX, y + offsetY);
          if (tile && tile.type !== TileTypes.SEA) tile.type = TileTypes.GRASS;
        }
      }
    }
  }

  private addObstacles(items: Array<[number, number, string]>): void {
    for (const [x, y, emoji] of items) {
      const tile = this.board.get(x, y);
      if (tile && tile.type !== TileTypes.SEA) tile.setContent(emoji, "obstacle");
    }
  }

  private addDecorations(items: Array<[number, number, string]>): void {
    for (const [x, y, emoji] of items) {
      const tile = this.board.get(x, y);
      if (tile && tile.type !== TileTypes.SEA && !tile.emoji) tile.setContent(emoji, "decoration");
    }
  }

  private initializeHero(): void {
    const entryX = CASTLE_START_X + Math.floor(CASTLE_SIZE / 2);
    const entryY = CASTLE_START_Y + CASTLE_SIZE;
    this.hero = new Hero({
      id: "hero-1",
      name: "Caballero",
      emoji: EmojisModel.HEROES.KNIGHT,
      position: { x: entryX, y: entryY },
      movementPoints: 12,
    });
  }

  private render(): void {
    this.innerHTML = `
      <div id="board-wrapper" aria-label="Mapa de aventuras">
        <div id="board-container"></div>
      </div>
    `;
    this.renderBoard();
  }

  private renderBoard(): void {
    const container = this.querySelector("#board-container") as HTMLElement | null;
    if (!container) return;

    container.innerHTML = "";
    container.style.gridTemplateColumns = `repeat(${this.board.width}, var(--tile-size))`;
    container.style.position = "relative";

    this.clearPath();
    this.selectionElement = null;
    const groups = new Map<
      string,
      { tiles: TileModel[]; min_x: number; max_x: number; min_y: number; max_y: number }
    >();

    for (const row of this.board.tiles) {
      for (const tile of row) {
        if (tile.groupId) {
          if (!groups.has(tile.groupId)) {
            groups.set(tile.groupId, {
              tiles: [],
              min_x: tile.x,
              max_x: tile.x,
              min_y: tile.y,
              max_y: tile.y,
            });
          }
          const group = groups.get(tile.groupId)!;
          group.tiles.push(tile);
          group.min_x = Math.min(group.min_x, tile.x);
          group.max_x = Math.max(group.max_x, tile.x);
          group.min_y = Math.min(group.min_y, tile.y);
          group.max_y = Math.max(group.max_y, tile.y);
        }
      }
    }

    for (const row of this.board.tiles) {
      for (const tile of row) {
        const div = document.createElement("div");
        div.className = "tile";
        div.classList.add(`tile--${tile.type.name}`);
        div.dataset.variation = String((tile.x * 17 + tile.y * 31) % 4);
        div.dataset.tileX = tile.x.toString();
        div.dataset.tileY = tile.y.toString();
        div.dataset.terrain = tile.type.name;
        div.dataset.terrainLabel = tile.type.label;
        div.dataset.movementCost = String(tile.type.movementCost);
        div.dataset.requiresBoat = String(tile.type.requiresBoat);
        div.dataset.transitable = String(tile.transitable);
        div.dataset.contentKind = tile.contentKind;

        this.applyTerrainBoundaryClasses(div, tile);

        if (tile.type === TileTypes.SEA) {
          const north = this.board.get(tile.x, tile.y - 1)?.type === TileTypes.SEA;
          const south = this.board.get(tile.x, tile.y + 1)?.type === TileTypes.SEA;
          const west = this.board.get(tile.x - 1, tile.y)?.type === TileTypes.SEA;
          const east = this.board.get(tile.x + 1, tile.y)?.type === TileTypes.SEA;
          if (!north) div.classList.add("sea--north");
          if (!south) div.classList.add("sea--south");
          if (!west) div.classList.add("sea--west");
          if (!east) div.classList.add("sea--east");
          if (!north && !west) div.classList.add("sea--northwest");
          if (!north && !east) div.classList.add("sea--northeast");
          if (!south && !west) div.classList.add("sea--southwest");
          if (!south && !east) div.classList.add("sea--southeast");
        }

        if (!tile.groupId && tile.emoji) {
          div.textContent = tile.emoji;
        }

        container.appendChild(div);
      }
    }

    groups.forEach(groupData => {
      const firstEmoji = groupData.tiles[0].emoji;
      if (firstEmoji) {
        const groupDiv = document.createElement("div");
        groupDiv.textContent = firstEmoji;
        const width = (groupData.max_x - groupData.min_x + 1) * 100 / this.board.width;
        const height = (groupData.max_y - groupData.min_y + 1) * 100 / this.board.height;
        const left = groupData.min_x * 100 / this.board.width;
        const top = groupData.min_y * 100 / this.board.height;
        groupDiv.style.position = "absolute";
        groupDiv.style.left = `${left}%`;
        groupDiv.style.top = `${top}%`;
        groupDiv.style.width = `${width}%`;
        groupDiv.style.height = `${height}%`;
        groupDiv.style.display = "flex";
        groupDiv.style.alignItems = "center";
        groupDiv.style.justifyContent = "center";
        groupDiv.style.fontSize = `calc(var(--tile-size) * ${Math.min(groupData.max_x - groupData.min_x + 1, groupData.max_y - groupData.min_y + 1)})`;
        groupDiv.style.lineHeight = "1";
        groupDiv.style.margin = "0";
        groupDiv.style.overflow = "hidden";
        groupDiv.style.pointerEvents = "none";
        container.appendChild(groupDiv);
      }
      if (firstEmoji === CASTLE_EMOJI) {
        const spanX = groupData.max_x - groupData.min_x + 1;
        const spanY = groupData.max_y - groupData.min_y + 1;
        const left = groupData.min_x * 100 / this.board.width;
        const top = groupData.min_y * 100 / this.board.height;
        const width = spanX * 100 / this.board.width;
        const height = spanY * 100 / this.board.height;
        const hitbox = document.createElement("div");
        hitbox.className = "board__hitbox";
        hitbox.style.left = `${left}%`;
        hitbox.style.top = `${top}%`;
        hitbox.style.width = `${width}%`;
        hitbox.style.height = `${height}%`;
        container.appendChild(hitbox);
      }
    });

    this.renderHero(container);
  }

  private applyTerrainBoundaryClasses(element: HTMLElement, tile: TileModel): void {
    const north = this.board.get(tile.x, tile.y - 1);
    const south = this.board.get(tile.x, tile.y + 1);
    const west = this.board.get(tile.x - 1, tile.y);
    const east = this.board.get(tile.x + 1, tile.y);
    const northDiffers = !!north && north.type !== tile.type;
    const southDiffers = !!south && south.type !== tile.type;
    const westDiffers = !!west && west.type !== tile.type;
    const eastDiffers = !!east && east.type !== tile.type;

    if (northDiffers) element.classList.add("terrain-edge--north");
    if (southDiffers) element.classList.add("terrain-edge--south");
    if (westDiffers) element.classList.add("terrain-edge--west");
    if (eastDiffers) element.classList.add("terrain-edge--east");

    const dominates = (neighbor: TileModel): boolean =>
      this.terrainPriority(tile.type.name) >= this.terrainPriority(neighbor.type.name);
    if (northDiffers && westDiffers && north && west && dominates(north) && dominates(west)) {
      element.classList.add("terrain-corner--northwest");
    }
    if (northDiffers && eastDiffers && north && east && dominates(north) && dominates(east)) {
      element.classList.add("terrain-corner--northeast");
    }
    if (southDiffers && westDiffers && south && west && dominates(south) && dominates(west)) {
      element.classList.add("terrain-corner--southwest");
    }
    if (southDiffers && eastDiffers && south && east && dominates(south) && dominates(east)) {
      element.classList.add("terrain-corner--southeast");
    }
  }

  private terrainPriority(terrain: string): number {
    const priorities: Record<string, number> = {
      grass: 1,
      dirt: 2,
      desert: 3,
      swamp: 4,
      snow: 5,
      lava: 6,
      sea: 7,
    };
    return priorities[terrain] ?? 0;
  }

  private renderHero(container: HTMLElement): void {
    if (!this.hero) return;

    if (!this.heroElement) {
      this.heroElement = document.createElement(HERO_TAG_NAME) as HeroComponent;
      this.heroElement.style.zIndex = "20";
    }

    this.heroElement.style.width = `${100 / this.board.width}%`;
    this.heroElement.style.height = `${100 / this.board.height}%`;
    this.updateHeroElementPosition();

    if (!this.heroElement.isConnected) {
      container.appendChild(this.heroElement);
    }

    this.heroElement.style.fontSize = "calc(var(--tile-size) * 0.74)";
    this.applyHeroData();
  }

  private applyHeroData(): void {
    if (!this.hero || !this.heroElement) {
      return;
    }

    const maybeHero = this.heroElement as unknown as { setHero?: (hero: Hero) => void };

    if (typeof maybeHero.setHero === "function") {
      maybeHero.setHero(this.hero);
      return;
    }

    this.heroElement.textContent = this.hero.emoji;
    this.heroElement.dataset.heroId = this.hero.id;

    customElements
      .whenDefined(HERO_TAG_NAME)
      .then(() => {
        if (!this.hero || !this.heroElement) return;
        const heroInstance = this.heroElement as unknown as { setHero?: (hero: Hero) => void };
        heroInstance.setHero?.(this.hero);
      })
      .catch(() => {
        // ignored: si falla la definición del custom element, dejamos el emoji plano.
      });
  }

  private updateHeroElementPosition(): void {
    if (!this.hero || !this.heroElement) {
      return;
    }
    this.heroElement.style.left = `${this.hero.position.x * 100 / this.board.width}%`;
    this.heroElement.style.top = `${this.hero.position.y * 100 / this.board.height}%`;
  }

  async animateHeroMovement(route: PathResult): Promise<void> {
    const path = route.points;
    if (!this.hero || path.length < 2 || this.heroIsMoving) {
      return;
    }

    const container = this.querySelector("#board-container") as HTMLElement | null;
    if (!container) {
      return;
    }

    this.renderHero(container);
    if (!this.heroElement) {
      return;
    }

    this.heroIsMoving = true;
    this.heroElement.style.pointerEvents = "none";
    this.heroElement.classList.add("board__hero--moving");

    for (let i = 1; i < path.length; i++) {
      const nextPoint = path[i];
      const nextTile = this.board.get(nextPoint.x, nextPoint.y);
      if (!nextTile || !this.hero.canSpend(nextTile.movementCost)) {
        this.heroIsMoving = false;
        this.heroElement.classList.remove("board__hero--moving");
        this.heroElement.style.pointerEvents = "auto";
        this.updatePathInfo("El movimiento se interrumpió: el siguiente paso ya no está disponible.");
        return;
      }
      this.hero.spend(nextTile.movementCost);
      this.hero.moveTo({ x: nextPoint.x, y: nextPoint.y });
      this.updateHeroElementPosition();
      this.removeVisitedHighlight(path[i - 1]);
      this.notifyView();
      await this.wait(HERO_STEP_DURATION_MS);
    }

    this.heroElement.classList.remove("board__hero--moving");
    this.heroElement.style.pointerEvents = "auto";
    this.heroIsMoving = false;
    const last = path[path.length - 1];
    this.retainedMessageState = GameState.Waiting;
    this.updatePathInfo(
      `Héroe llegó a (${last.x}, ${last.y}). Costo ${this.formatCost(route.cost)}; ` +
      `quedan ${this.formatCost(this.hero.movementPoints)} puntos.`
    );
  }

  private removeVisitedHighlight(point: PointModel): void {
    const tileElement = this.findTileElement(point.x, point.y);
    if (tileElement) {
      tileElement.classList.remove("tile--path");
      tileElement.classList.remove("tile--path-valid");
      tileElement.classList.remove("tile--path-invalid");
    }
    this.pathHighlightTiles = this.pathHighlightTiles.filter((tile) => tile !== tileElement);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  private highlightPathTiles(route: PathResult): void {
    this.pathHighlightTiles = [];
    const availableMovement = this.hero?.movementPoints ?? 0;
    let accumulatedCost = 0;
    for (let index = 0; index < route.points.length; index++) {
      const point = route.points[index];
      if (index > 0) {
        accumulatedCost += this.board.get(point.x, point.y)?.movementCost ?? Infinity;
      }
      const tileElement = this.findTileElement(point.x, point.y);
      if (tileElement) {
        tileElement.classList.add("tile--path");
        tileElement.classList.add(
          accumulatedCost <= availableMovement ? "tile--path-valid" : "tile--path-invalid"
        );
        this.pathHighlightTiles.push(tileElement);
      }
    }
  }

  private updatePathInfo(message: string): void {
    this.message = message;
    this.notifyView();
  }

  private resizeBoard(): void {
    const wrapper = this.getViewport();
    const container = this.querySelector<HTMLElement>("#board-container");
    if (!wrapper || !container || !wrapper.clientWidth || !wrapper.clientHeight) return;

    const centerX = (wrapper.scrollLeft + wrapper.clientWidth / 2) / this.tileSize;
    const centerY = (wrapper.scrollTop + wrapper.clientHeight / 2) / this.tileSize;
    this.tileSize = Math.max(
      MIN_TILE_SIZE,
      wrapper.clientWidth / VISIBLE_TILES,
      wrapper.clientHeight / VISIBLE_TILES,
    );
    container.style.setProperty("--tile-size", `${this.tileSize}px`);
    container.style.width = `${this.board.width * this.tileSize}px`;
    container.style.height = `${this.board.height * this.tileSize}px`;
    if (this.hasSized) {
      wrapper.scrollLeft = centerX * this.tileSize - wrapper.clientWidth / 2;
      wrapper.scrollTop = centerY * this.tileSize - wrapper.clientHeight / 2;
    }
    this.hasSized = true;
    this.notifyView();
  }

  private notifyView(): void {
    this.dispatchEvent(new Event("adventure-update"));
  }

  private formatCost(cost: number): string {
    return Number.isInteger(cost) ? String(cost) : cost.toFixed(1);
  }

  private findTileElement(x: number, y: number): HTMLElement | null {
    return this.querySelector(`[data-tile-x="${x}"][data-tile-y="${y}"]`) as HTMLElement | null;
  }

  private resolveDirection(prev: PointModel, current: PointModel): string {
    const dx = current.x - prev.x;
    const dy = current.y - prev.y;

    if (dx === 1 && dy === 0) return EmojisModel.DIRECTIONS.RIGHT;
    if (dx === -1 && dy === 0) return EmojisModel.DIRECTIONS.LEFT;
    if (dx === 0 && dy === -1) return EmojisModel.DIRECTIONS.UP;
    if (dx === 0 && dy === 1) return EmojisModel.DIRECTIONS.DOWN;
    if (dx === 1 && dy === -1) return EmojisModel.DIRECTIONS.UP_RIGHT;
    if (dx === 1 && dy === 1) return EmojisModel.DIRECTIONS.DOWN_RIGHT;
    if (dx === -1 && dy === 1) return EmojisModel.DIRECTIONS.DOWN_LEFT;
    if (dx === -1 && dy === -1) return EmojisModel.DIRECTIONS.UP_LEFT;

    return "?";
  }
}
