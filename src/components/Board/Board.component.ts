import { BoardModel } from "../../models/board.model.js";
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

const TILE_SIZE = 38;
const CASTLE_GROUP_ID = "Player_1_Castle";
const CASTLE_START_X = 5;
const CASTLE_START_Y = 5;
const CASTLE_SIZE = 4;
const CASTLE_EMOJI = "🏰";
const HERO_TAG_NAME = "hero-component";
const HERO_STEP_DURATION_MS = 500;
const UI_VERSION = "2026-08-15.4";

export class BoardComponent extends GameComponent {
  private board: BoardModel;
  private arrowOverlay: HTMLElement | null = null;
  private selectionElement: HTMLElement | null = null;
  private pathHighlightTiles: HTMLElement[] = [];
  private pathInfoElement: HTMLElement | null = null;
  private hitboxOverlay: HTMLElement | null = null;
  private hero: Hero | null = null;
  private heroElement: HeroComponent | null = null;
  private heroIsMoving = false;

  constructor() {
    super();
    this.board = new BoardModel(20, 20);
    this.initializeBoard();
    this.initializeHero();
  }

  connectedCallback(): void {
    super.connectedCallback();
    this.render();

    this.pathInfoElement = this.querySelector("#path-info") as HTMLElement | null;

    const wrapper = this.querySelector("#board-wrapper") as HTMLElement | null;
    if (wrapper) {
      enableDragScroll(wrapper);
    }

    this.updateGameState(this.controller.getState());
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
    this.updatePathInfo(`Sin camino desde (${start.x}, ${start.y}) a (${goal.x}, ${goal.y}).`);
  }

  clearTileSelection(): void {
    if (this.selectionElement) {
      this.selectionElement.style.outline = "";
      this.selectionElement.style.outlineOffset = "";
      this.selectionElement = null;
    }
  }

  calculatePath(start: PointModel, goal: PointModel): PointModel[] | null {
    const matrix = this.board.getTransitableMatrix();
    return this.board.aStar(matrix, start, goal);
  }

  renderPath(path: PointModel[]): void {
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

    for (let i = 1; i < path.length; i++) {
      const prevPoint = path[i - 1];
      const currentPoint = path[i];

      const arrowTile = document.createElement("div");
      arrowTile.style.position = "absolute";
      arrowTile.style.width = `${TILE_SIZE}px`;
      arrowTile.style.height = `${TILE_SIZE}px`;
      arrowTile.style.left = `${prevPoint.x * TILE_SIZE}px`;
      arrowTile.style.top = `${prevPoint.y * TILE_SIZE}px`;
      arrowTile.style.display = "flex";
      arrowTile.style.alignItems = "center";
      arrowTile.style.justifyContent = "center";
      arrowTile.style.fontSize = "24px";
      arrowTile.style.color = "rgba(0, 0, 255, 0.7)";
      arrowTile.style.fontFamily = "Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
      arrowTile.textContent = this.resolveDirection(prevPoint, currentPoint);

      overlay.appendChild(arrowTile);
    }

    container.appendChild(overlay);
    this.arrowOverlay = overlay;
    this.highlightPathTiles(path);
    this.updatePathInfo(`Camino de ${Math.max(path.length - 1, 0)} pasos`);
  }

  clearPath(): void {
    if (this.arrowOverlay) {
      this.arrowOverlay.remove();
      this.arrowOverlay = null;
    }

    if (this.pathHighlightTiles.length > 0) {
      for (const tile of this.pathHighlightTiles) {
        tile.classList.remove("tile--path");
      }
      this.pathHighlightTiles = [];
    }
  }

  updateGameState(state: GameState): void {
    const stateElement = this.querySelector("#game-state") as HTMLElement | null;
    if (stateElement) {
      stateElement.textContent = state;
    }

    if (state === GameState.Waiting) {
      this.updatePathInfo("Selecciona un héroe para trazar camino.");
    } else if (state === GameState.HeroSelected) {
      this.updatePathInfo("Selecciona un destino para el héroe.");
    } else if (state === GameState.HeroMoving) {
      this.updatePathInfo("El héroe está avanzando...");
    }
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
    this.board.get(0, 0)!.emoji = "🌲";
    this.board.get(1, 0)!.emoji = "🌲";

    for (let y = CASTLE_START_Y; y < CASTLE_START_Y + CASTLE_SIZE; y++) {
      for (let x = CASTLE_START_X; x < CASTLE_START_X + CASTLE_SIZE; x++) {
        const tile = this.board.get(x, y);
        if (tile) {
          tile.emoji = CASTLE_EMOJI;
          tile.groupId = CASTLE_GROUP_ID;
        }
      }
    }

    const waterTiles: [number, number][] = [
      [10, 10],
      [10, 11],
      [11, 10],
      [11, 11],
    ];
    for (const [x, y] of waterTiles) {
      const t = this.board.get(x, y)!;
      t.type = TileTypes.WATER;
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
      <div id="board-wrapper" style="
          width:100%;
          height:100%;
          overflow:auto;
          position:relative;
          scrollbar-width: thin;
          scrollbar-color: green transparent;
          cursor: grab;
        ">
          <div id="board-container" style="
            position: relative;
            display: grid;
            grid-template-columns: repeat(${this.board.width}, ${TILE_SIZE}px);
            gap: 0px;
            background: #181a1f;
          ">
          </div>
      </div>
      <div class="board-status" style="
        margin-top: 12px;
        font-family: sans-serif;
        font-size: 14px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      ">
        <div id="board-version">Versión: ${UI_VERSION}</div>
        <div>Estado: <span id="game-state">${this.controller.getState()}</span></div>
        <div id="path-info">Selecciona un héroe para trazar camino.</div>
      </div>
      <style>
        .tile {
          width: ${TILE_SIZE}px;
          height: ${TILE_SIZE}px;
          display: grid;
          place-items: center;
          font-size: 20px;
          border-radius: 0px;
          user-select: none;
          transition: transform 0.1s ease, filter 0.1s ease;
          position: relative;
        }
        .tile:hover {
          transform: scale(1.05);
          filter: brightness(1.2);
          outline: 1px solid rgba(255, 255, 255, 0.4);
        }
        .tile--path::after {
          content: "";
          position: absolute;
          inset: 4px;
          background: rgba(0, 0, 255, 0.18);
          border-radius: 4px;
        }
        .board__hitbox {
          position: absolute;
          border: 2px dashed rgba(255, 215, 0, 0.8);
          pointer-events: none;
          box-sizing: border-box;
        }
        .board__hero--moving {
          animation: hero-pulse 0.8s ease-in-out infinite alternate;
        }
        @keyframes hero-pulse {
          from {
            transform: scale(1);
            filter: drop-shadow(0 0 6px rgba(255, 215, 0, 0.4));
          }
          to {
            transform: scale(1.1);
            filter: drop-shadow(0 0 12px rgba(255, 215, 0, 0.8));
          }
        }
      </style>
    `;

    this.pathInfoElement = this.querySelector("#path-info") as HTMLElement | null;
    this.renderBoard();
  }

  private renderBoard(): void {
    const container = this.querySelector("#board-container") as HTMLElement | null;
    if (!container) return;

    container.innerHTML = "";
    container.style.gridTemplateColumns = `repeat(${this.board.width}, ${TILE_SIZE}px)`;
    container.style.position = "relative";

    this.clearPath();
    this.selectionElement = null;
    if (this.hitboxOverlay) {
      this.hitboxOverlay.remove();
      this.hitboxOverlay = null;
    }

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
        div.style.backgroundColor = tile.color;
        div.dataset.tileX = tile.x.toString();
        div.dataset.tileY = tile.y.toString();

        if (!tile.groupId && tile.emoji) {
          div.textContent = tile.emoji;
        }

        container.appendChild(div);
      }
    }

    groups.forEach((groupData, groupId) => {
      const firstEmoji = groupData.tiles[0].emoji;
      if (firstEmoji) {
        const groupDiv = document.createElement("div");
        groupDiv.textContent = firstEmoji;
        const width = (groupData.max_x - groupData.min_x + 1) * TILE_SIZE;
        const height = (groupData.max_y - groupData.min_y + 1) * TILE_SIZE;
        const left = groupData.min_x * TILE_SIZE;
        const top = groupData.min_y * TILE_SIZE;
        groupDiv.style.position = "absolute";
        groupDiv.style.left = `${left}px`;
        groupDiv.style.top = `${top}px`;
        groupDiv.style.width = `${width}px`;
        groupDiv.style.height = `${height}px`;
        groupDiv.style.display = "flex";
        groupDiv.style.alignItems = "center";
        groupDiv.style.justifyContent = "center";
        groupDiv.style.fontSize = `${Math.min(width, height)}px`;
        groupDiv.style.lineHeight = `${height}px`;
        groupDiv.style.margin = "0";
        groupDiv.style.overflow = "hidden";
        groupDiv.style.pointerEvents = "none";
        container.appendChild(groupDiv);
      }
      if (groupId === CASTLE_GROUP_ID) {
        const spanX = groupData.max_x - groupData.min_x + 1;
        const spanY = groupData.max_y - groupData.min_y + 1;
        const left = groupData.min_x * TILE_SIZE;
        const top = groupData.min_y * TILE_SIZE;
        const width = spanX * TILE_SIZE;
        const height = spanY * TILE_SIZE;
        const hitbox = document.createElement("div");
        hitbox.className = "board__hitbox";
        hitbox.style.left = `${left}px`;
        hitbox.style.top = `${top}px`;
        hitbox.style.width = `${width}px`;
        hitbox.style.height = `${height}px`;
        container.appendChild(hitbox);
        this.hitboxOverlay = hitbox;
      }
    });

    this.renderHero(container);
  }

  private renderHero(container: HTMLElement): void {
    if (!this.hero) return;

    if (!this.heroElement) {
      this.heroElement = document.createElement(HERO_TAG_NAME) as HeroComponent;
      this.heroElement.style.zIndex = "20";
    }

    this.heroElement.style.width = `${TILE_SIZE}px`;
    this.heroElement.style.height = `${TILE_SIZE}px`;
    this.updateHeroElementPosition();

    if (!this.heroElement.isConnected) {
      container.appendChild(this.heroElement);
    }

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
    this.heroElement.style.left = `${this.hero.position.x * TILE_SIZE}px`;
    this.heroElement.style.top = `${this.hero.position.y * TILE_SIZE}px`;
  }

  async animateHeroMovement(path: PointModel[]): Promise<void> {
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
      this.hero.position = { x: nextPoint.x, y: nextPoint.y };
      this.updateHeroElementPosition();
      this.removeVisitedHighlight(path[i - 1]);
      await this.wait(HERO_STEP_DURATION_MS);
    }

    this.heroElement.classList.remove("board__hero--moving");
    this.heroElement.style.pointerEvents = "auto";
    this.heroIsMoving = false;
    const last = path[path.length - 1];
    this.updatePathInfo(`Héroe llegó a (${last.x}, ${last.y}).`);
  }

  private removeVisitedHighlight(point: PointModel): void {
    const tileElement = this.findTileElement(point.x, point.y);
    if (tileElement) {
      tileElement.classList.remove("tile--path");
    }
    this.pathHighlightTiles = this.pathHighlightTiles.filter((tile) => tile !== tileElement);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
  }

  private highlightPathTiles(path: PointModel[]): void {
    this.pathHighlightTiles = [];
    for (const point of path) {
      const tileElement = this.findTileElement(point.x, point.y);
      if (tileElement) {
        tileElement.classList.add("tile--path");
        this.pathHighlightTiles.push(tileElement);
      }
    }
  }

  private updatePathInfo(message: string): void {
    if (!this.pathInfoElement) {
      this.pathInfoElement = this.querySelector("#path-info") as HTMLElement | null;
    }
    if (this.pathInfoElement) {
      this.pathInfoElement.textContent = message;
    }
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
