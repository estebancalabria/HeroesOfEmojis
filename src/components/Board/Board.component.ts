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

export type BoardView = {
  width: number;
  height: number;
  tileSize: number;
  tiles: ReadonlyArray<{
    x: number;
    y: number;
    type: string;
    color: string;
    emoji: string | null;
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
const BOARD_SIZE = 32;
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
    this.board = new BoardModel(BOARD_SIZE, BOARD_SIZE);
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
        color: tile.color,
        emoji: tile.emoji ?? null,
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
      arrowTile.style.width = `${100 / this.board.width}%`;
      arrowTile.style.height = `${100 / this.board.height}%`;
      arrowTile.style.left = `${prevPoint.x * 100 / this.board.width}%`;
      arrowTile.style.top = `${prevPoint.y * 100 / this.board.height}%`;
      arrowTile.style.display = "flex";
      arrowTile.style.alignItems = "center";
      arrowTile.style.justifyContent = "center";
      arrowTile.style.fontSize = "calc(var(--tile-size) * 0.55)";
      arrowTile.style.color = "#f9df84";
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
    this.board.get(0, 0)!.emoji = "🌲";
    this.board.get(1, 0)!.emoji = "🌲";

    const castles = [
      { x: CASTLE_START_X, y: CASTLE_START_Y, id: CASTLE_GROUP_ID },
      { x: BOARD_SIZE - CASTLE_SIZE - 1, y: BOARD_SIZE - CASTLE_SIZE - 1, id: "Castle_2" },
    ];
    for (const castle of castles) {
      for (let y = castle.y; y < castle.y + CASTLE_SIZE; y++) {
        for (let x = castle.x; x < castle.x + CASTLE_SIZE; x++) {
          const tile = this.board.get(x, y)!;
          tile.emoji = CASTLE_EMOJI;
          tile.groupId = castle.id;
        }
      }
    }

    const lakes: [number, number][][] = [
      [[10, 10], [10, 11], [11, 10], [11, 11]],
      [[21, 5], [22, 5], [20, 6], [21, 6], [22, 6], [23, 6], [20, 7], [21, 7], [22, 7], [21, 8]],
      [[27, 11], [28, 11], [26, 12], [27, 12], [28, 12], [29, 12], [27, 13], [28, 13]],
      [[4, 20], [5, 20], [3, 21], [4, 21], [5, 21], [6, 21], [4, 22], [5, 22]],
      [[18, 22], [19, 22], [17, 23], [18, 23], [19, 23], [20, 23], [18, 24], [19, 24]],
    ];
    for (const lake of lakes) {
      for (const [x, y] of lake) {
        this.board.get(x, y)!.type = TileTypes.WATER;
      }
    }

    const forestCenters: [number, number][] = [
      [2, 2], [14, 3], [26, 4], [3, 15],
      [15, 17], [26, 18], [7, 26], [19, 27],
    ];
    const treeOffsets: [number, number][] = [
      [-2, 0], [-1, -1], [-1, 0], [-1, 1], [0, -2], [0, -1],
      [0, 0], [0, 1], [1, -1], [1, 0], [1, 1], [2, 0],
    ];
    for (const [centerX, centerY] of forestCenters) {
      for (const [dx, dy] of treeOffsets) {
        const tile = this.board.get(centerX + dx, centerY + dy);
        if (tile && !tile.emoji && tile.type !== TileTypes.WATER) {
          tile.emoji = "🌲";
        }
      }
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
      this.notifyView();
      await this.wait(HERO_STEP_DURATION_MS);
    }

    this.heroElement.classList.remove("board__hero--moving");
    this.heroElement.style.pointerEvents = "auto";
    this.heroIsMoving = false;
    const last = path[path.length - 1];
    this.retainedMessageState = GameState.Waiting;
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
