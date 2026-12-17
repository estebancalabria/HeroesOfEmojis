import { BoardComponent, type BoardView } from "./Board/Board.component.js";
import { GameState } from "../models/game-state.model.js";

type CastleView = {
  id: string;
  emoji: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
};

function requiredElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`No se encontró el elemento de interfaz: ${selector}`);
  return element;
}

export class AdventureUI {
  private readonly board: BoardComponent;
  private readonly minimap = requiredElement<HTMLButtonElement>("#minimap");
  private readonly canvas = requiredElement<HTMLCanvasElement>("#minimap-canvas");
  private readonly minimapViewport = requiredElement<HTMLElement>("#minimap-viewport");
  private readonly heroSelect = requiredElement<HTMLButtonElement>("#hero-select");
  private readonly rosterGrid = requiredElement<HTMLElement>("#roster-grid");
  private readonly selectHeroAction = requiredElement<HTMLButtonElement>("#action-select-hero");
  private readonly centerHeroAction = requiredElement<HTMLButtonElement>("#action-center-hero");
  private readonly centerCastleAction = requiredElement<HTMLButtonElement>("#action-center-castle");
  private readonly nextTurnAction = requiredElement<HTMLButtonElement>("#action-next-turn");
  private readonly rosterHeroEmoji = requiredElement<HTMLElement>("#roster-hero-emoji");
  private readonly rosterHeroName = requiredElement<HTMLElement>("#roster-hero-name");
  private readonly heroEmpty = requiredElement<HTMLElement>("#hero-empty");
  private readonly heroDetails = requiredElement<HTMLElement>("#hero-details");
  private readonly heroEmoji = requiredElement<HTMLElement>("#hero-emoji");
  private readonly heroName = requiredElement<HTMLElement>("#hero-name");
  private readonly heroPosition = requiredElement<HTMLElement>("#hero-position");
  private readonly heroMovement = requiredElement<HTMLElement>("#hero-movement");
  private readonly statusMessage = requiredElement<HTMLElement>("#status-message");
  private readonly statusTerrain = requiredElement<HTMLElement>("#status-terrain");
  private readonly statusState = requiredElement<HTMLElement>("#status-state");
  private readonly statusVersion = requiredElement<HTMLElement>("#status-version");
  private viewport: HTMLElement | null = null;
  private selectedCastleId: string | null = null;
  private readonly castleButtons = new Map<string, HTMLButtonElement>();

  constructor(board: BoardComponent) {
    this.board = board;
    this.board.addEventListener("adventure-update", this.update);
    this.board.addEventListener("adventure-detach", this.detachViewport);
    this.minimap.addEventListener("click", this.navigateMinimap);
    this.minimap.addEventListener("keydown", this.navigateMinimapWithKeyboard);
    this.heroSelect.addEventListener("click", this.selectHero);
    this.selectHeroAction.addEventListener("click", this.selectHero);
    this.centerHeroAction.addEventListener("click", this.centerHero);
    this.centerCastleAction.addEventListener("click", this.centerCastle);
    this.nextTurnAction.addEventListener("click", this.startNextTurn);
    this.update();
  }

  private update = (): void => {
    const view = this.board.getView();
    const castles = this.getCastles(view);
    this.connectViewport();
    this.drawMinimap(view, castles);
    this.updateViewport(view);
    this.updateCastleButtons(castles);

    const hero = view.hero;
    const moving = view.state === GameState.HeroMoving;
    this.heroSelect.disabled = !hero || moving;
    this.selectHeroAction.disabled = !hero || moving;
    this.centerHeroAction.disabled = !hero;
    this.centerCastleAction.disabled = castles.length === 0;
    this.nextTurnAction.disabled = !hero || moving;
    this.heroSelect.setAttribute("aria-pressed", String(view.heroSelected));
    this.selectHeroAction.setAttribute("aria-pressed", String(view.heroSelected));
    this.rosterHeroEmoji.textContent = hero?.emoji ?? "";
    this.rosterHeroName.textContent = hero?.name ?? "Sin héroe";
    this.heroEmpty.hidden = !!hero && view.heroSelected;
    this.heroDetails.hidden = !hero || !view.heroSelected;
    if (hero) {
      this.heroEmoji.textContent = hero.emoji;
      this.heroName.textContent = hero.name;
      this.heroPosition.textContent = `(${hero.x}, ${hero.y})`;
      this.heroMovement.textContent = Number.isInteger(hero.movementPoints)
        ? String(hero.movementPoints)
        : hero.movementPoints.toFixed(1);
    }

    const stateLabels: Record<GameState, string> = {
      [GameState.Waiting]: "En espera",
      [GameState.HeroSelected]: "Héroe seleccionado",
      [GameState.HeroMoving]: "Héroe en movimiento",
      [GameState.PathShown]: "Camino trazado",
    };
    if (this.statusMessage.textContent !== view.message) {
      this.statusMessage.textContent = view.message;
    }
    this.statusState.textContent = stateLabels[view.state];
    this.statusVersion.textContent = view.version;
  };

  private connectViewport(): void {
    const current = this.board.getViewport();
    if (current === this.viewport) return;
    this.viewport?.removeEventListener("scroll", this.onScroll);
    this.viewport?.removeEventListener("pointermove", this.showTerrain);
    this.viewport?.removeEventListener("pointerleave", this.clearTerrain);
    this.viewport = current;
    this.viewport?.addEventListener("scroll", this.onScroll, { passive: true });
    this.viewport?.addEventListener("pointermove", this.showTerrain);
    this.viewport?.addEventListener("pointerleave", this.clearTerrain);
  }

  private onScroll = (): void => {
    this.updateViewport(this.board.getView());
  };

  private detachViewport = (): void => {
    this.viewport?.removeEventListener("scroll", this.onScroll);
    this.viewport?.removeEventListener("pointermove", this.showTerrain);
    this.viewport?.removeEventListener("pointerleave", this.clearTerrain);
    this.viewport = null;
    this.clearTerrain();
  };

  private showTerrain = (event: PointerEvent): void => {
    const target = event.target;
    const tile = target instanceof Element ? target.closest<HTMLElement>("[data-terrain]") : null;
    if (!tile) {
      this.clearTerrain();
      return;
    }
    const terrain = tile.dataset.terrain;
    if (!terrain) {
      this.clearTerrain();
      return;
    }
    const label = tile.dataset.terrainLabel ?? terrain;
    const cost = Number(tile.dataset.movementCost);
    const movement = tile.dataset.requiresBoat === "true"
      ? "requiere barco"
      : `costo ${Number.isInteger(cost) ? cost : cost.toFixed(1)}`;
    const content = tile.dataset.contentKind === "obstacle" || tile.dataset.contentKind === "structure"
      ? " · bloqueado"
      : "";
    this.statusTerrain.textContent =
      `${label} · ${tile.dataset.tileX}, ${tile.dataset.tileY} · ${movement}${content}`;
  };

  private clearTerrain = (): void => {
    this.statusTerrain.textContent = "";
  };

  private getCastles(view: BoardView): CastleView[] {
    const castles = new Map<string, CastleView>();
    for (const tile of view.tiles) {
      if (!tile.groupId || !tile.emoji) continue;
      const castle = castles.get(tile.groupId);
      if (castle) {
        castle.minX = Math.min(castle.minX, tile.x);
        castle.maxX = Math.max(castle.maxX, tile.x);
        castle.minY = Math.min(castle.minY, tile.y);
        castle.maxY = Math.max(castle.maxY, tile.y);
      } else {
        castles.set(tile.groupId, {
          id: tile.groupId,
          emoji: tile.emoji,
          minX: tile.x,
          maxX: tile.x,
          minY: tile.y,
          maxY: tile.y,
        });
      }
    }
    return [...castles.values()];
  }

  private updateCastleButtons(castles: CastleView[]): void {
    const currentIds = new Set(castles.map(castle => castle.id));
    for (const [id, button] of this.castleButtons) {
      if (!currentIds.has(id)) {
        button.remove();
        this.castleButtons.delete(id);
      }
    }
    if (this.selectedCastleId && !currentIds.has(this.selectedCastleId)) {
      this.selectedCastleId = null;
    }

    castles.forEach((castle, index) => {
      let button = this.castleButtons.get(castle.id);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "portrait-button";
        const emoji = document.createElement("span");
        emoji.className = "portrait-button__emoji";
        emoji.textContent = castle.emoji;
        const name = document.createElement("span");
        name.className = "portrait-button__name";
        button.append(emoji, name);
        button.addEventListener("click", () => this.selectCastle(castle.id));
        this.rosterGrid.appendChild(button);
        this.castleButtons.set(castle.id, button);
      }
      const label = `Castillo ${index + 1}`;
      const name = button.querySelector(".portrait-button__name");
      if (name) name.textContent = label;
      button.title = `Seleccionar ${label.toLowerCase()} en el panel`;
      button.setAttribute("aria-pressed", String(this.selectedCastleId === castle.id));
    });
  }

  private drawMinimap(view: BoardView, castles: CastleView[]): void {
    const scale = 8;
    this.canvas.width = view.width * scale;
    this.canvas.height = view.height * scale;
    this.minimap.style.aspectRatio = `${view.width} / ${view.height}`;
    const context = this.canvas.getContext("2d");
    if (!context) throw new Error("No se pudo crear el minimapa.");

    const colors: Record<string, string> = {
      grass: "#658748",
      dirt: "#8d7252",
      snow: "#cfdad1",
      swamp: "#55654a",
      lava: "#713e36",
      desert: "#bba675",
      sea: "#367e8c",
    };
    for (const tile of view.tiles) {
      context.fillStyle = colors[tile.type] ?? tile.color;
      context.fillRect(tile.x * scale, tile.y * scale, scale, scale);
      if (tile.emoji && !tile.groupId) {
        context.fillStyle = tile.contentKind === "decoration" ? "#7d8e58" : "#294926";
        context.fillRect(tile.x * scale + 2, tile.y * scale + 1, 4, 6);
      }
    }
    for (const castle of castles) {
      context.fillStyle = "#2c1c13";
      context.fillRect(castle.minX * scale, castle.minY * scale,
        (castle.maxX - castle.minX + 1) * scale, (castle.maxY - castle.minY + 1) * scale);
      context.fillStyle = "#e2be69";
      context.fillRect(castle.minX * scale + 2, castle.minY * scale + 2,
        (castle.maxX - castle.minX + 1) * scale - 4, (castle.maxY - castle.minY + 1) * scale - 4);
    }
    if (view.hero) {
      context.fillStyle = "#281b13";
      context.fillRect(view.hero.x * scale - 1, view.hero.y * scale - 1, scale + 2, scale + 2);
      context.fillStyle = "#fff1bd";
      context.fillRect(view.hero.x * scale + 1, view.hero.y * scale + 1, scale - 2, scale - 2);
    }
  }

  private updateViewport(view: BoardView): void {
    const viewport = this.viewport;
    if (!viewport) return;
    const width = view.width * view.tileSize;
    const height = view.height * view.tileSize;
    const left = Math.min(viewport.scrollLeft / width, 1);
    const top = Math.min(viewport.scrollTop / height, 1);
    this.minimapViewport.style.left = `${left * 100}%`;
    this.minimapViewport.style.top = `${top * 100}%`;
    this.minimapViewport.style.width = `${Math.min(viewport.clientWidth / width, 1 - left) * 100}%`;
    this.minimapViewport.style.height = `${Math.min(viewport.clientHeight / height, 1 - top) * 100}%`;
  }

  private navigateMinimap = (event: MouseEvent): void => {
    if (event.detail === 0 || !this.viewport) return;
    const bounds = this.minimap.getBoundingClientRect();
    const view = this.board.getView();
    const x = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const y = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    this.viewport.scrollLeft = x * view.width * view.tileSize - this.viewport.clientWidth / 2;
    this.viewport.scrollTop = y * view.height * view.tileSize - this.viewport.clientHeight / 2;
  };

  private navigateMinimapWithKeyboard = (event: KeyboardEvent): void => {
    if (!this.viewport) return;
    const directions: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = this.board.getView().tileSize * 3;
    this.viewport.scrollLeft += direction[0] * step;
    this.viewport.scrollTop += direction[1] * step;
  };

  private selectHero = (): void => {
    this.board.selectHeroFromPanel();
  };

  private selectCastle(id: string): void {
    this.selectedCastleId = this.selectedCastleId === id ? null : id;
    this.update();
  }

  private centerHero = (): void => {
    const hero = this.board.getView().hero;
    if (hero) this.centerOn(hero.x, hero.y);
  };

  private centerCastle = (): void => {
    const castles = this.getCastles(this.board.getView());
    const castle = castles.find(item => item.id === this.selectedCastleId) ?? castles[0];
    if (castle) this.centerOn((castle.minX + castle.maxX) / 2, (castle.minY + castle.maxY) / 2);
  };

  private startNextTurn = (): void => {
    this.board.startNextTurnFromPanel();
  };

  private centerOn(x: number, y: number): void {
    if (!this.viewport) return;
    const size = this.board.getView().tileSize;
    this.viewport.scrollLeft = (x + 0.5) * size - this.viewport.clientWidth / 2;
    this.viewport.scrollTop = (y + 0.5) * size - this.viewport.clientHeight / 2;
  }
}
