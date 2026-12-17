import { BoardComponent, TileClickPayload } from "../components/Board/Board.component.js";
import { HeroComponent, HeroClickPayload } from "../components/Hero/Hero.component.js";
import { GameComponent } from "../components/GameComponent.js";
import { GameState } from "../models/game-state.model.js";
import type { Hero } from "../models/hero.model.js";
import type { PointModel } from "../models/point.model.js";

export class GameController {
  private state: GameState = GameState.Waiting;
  private selectedHero: Hero | null = null;
  private readonly components = new Set<GameComponent>();
  private boardComponent: BoardComponent | null = null;
  private movementPromise: Promise<void> | null = null;

  getState(): GameState {
    return this.state;
  }

  registerComponent(component: GameComponent): void {
    this.components.add(component);

    if (component instanceof BoardComponent) {
      this.boardComponent = component;
    }

    component.updateGameState(this.state);
  }

  unregisterComponent(component: GameComponent): void {
    this.components.delete(component);

    if (component === this.boardComponent) {
      this.boardComponent = null;
    }

    if (component instanceof HeroComponent) {
      const heroId = component.getHeroId();
      if (heroId && this.selectedHero && this.selectedHero.id === heroId) {
        this.selectedHero = null;
        this.state = GameState.Waiting;
        this.broadcastState();
      }
    }
  }

  isHeroSelected(heroId: string): boolean {
    return this.selectedHero?.id === heroId;
  }

  startNextTurn(): void {
    if (this.movementPromise) return;
    this.boardComponent?.beginInteraction();
    this.selectedHero = null;
    this.state = GameState.Waiting;
    this.boardComponent?.startNextTurn();
    this.broadcastState();
  }

  selectHero(hero: Hero): void {
    if (this.movementPromise) return;

    this.boardComponent?.beginInteraction();
    this.selectedHero = hero;
    this.state = GameState.HeroSelected;

    if (this.boardComponent) {
      this.boardComponent.clearTileSelection();
      this.boardComponent.clearPath();
    }

    this.broadcastState();
  }

  click(gameState: GameState, component: GameComponent, payload?: unknown): void {
    if (this.movementPromise) {
      return;
    }

    if (component instanceof BoardComponent) {
      void this.handleBoardClick(component, payload as TileClickPayload | undefined);
      return;
    }

    if (component instanceof HeroComponent) {
      this.handleHeroClick(component, payload as HeroClickPayload | undefined);
    }
  }

  private async handleBoardClick(
    component: BoardComponent,
    payload?: TileClickPayload
  ): Promise<void> {
    if (!payload || payload.kind !== "tile") {
      return;
    }

    component.beginInteraction();
    if (!this.selectedHero) {
      component.clearTileSelection();
      component.clearPath();
      this.state = GameState.Waiting;
      this.broadcastState();
      return;
    }

    if (this.movementPromise) {
      return;
    }

    const start: PointModel = { x: this.selectedHero.position.x, y: this.selectedHero.position.y };
    const goal = { x: payload.tile.x, y: payload.tile.y };

    const route = component.calculatePath(start, goal);

    component.clearTileSelection();
    component.handleTileSelection(payload.tile);

    if (!route || route.points.length < 2) {
      component.clearPath();
      component.showNoPath(start, goal);
      this.state = GameState.HeroSelected;
      this.broadcastState();
      return;
    }

    component.renderPath(route);
    const affordableRoute = component.getAffordableRoute(route, this.selectedHero.movementPoints);
    if (affordableRoute.points.length < 2) {
      component.showInsufficientMovement(route.cost, this.selectedHero.movementPoints);
      this.state = GameState.HeroSelected;
      this.broadcastState();
      return;
    }

    this.state = GameState.HeroMoving;
    this.broadcastState();

    try {
      this.movementPromise = component.animateHeroMovement(affordableRoute);
      await this.movementPromise;
    } finally {
      this.movementPromise = null;
      component.clearPath();
      component.clearTileSelection();
      this.selectedHero = null;
      this.state = GameState.Waiting;
      this.broadcastState();
    }
  }

  private handleHeroClick(component: HeroComponent, payload?: HeroClickPayload): void {
    if (!payload || payload.kind !== "hero") {
      return;
    }

    this.selectHero(payload.hero);
  }

  private broadcastState(): void {
    for (const component of this.components) {
      component.updateGameState(this.state);
    }
  }
}
