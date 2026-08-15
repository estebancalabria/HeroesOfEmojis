import { BoardComponent, TileClickPayload } from "../components/Board/Board.component.js";
import { GameComponent } from "../components/GameComponent.js";
import { GameState } from "../models/game-state.model.js";
import { PointModel } from "../models/point.model.js";

export class GameController {
  private state: GameState = GameState.Waiting;
  private selectedStartTile: PointModel | null = null;

  getState(): GameState {
    return this.state;
  }

  click(gameState: GameState, component: GameComponent, payload?: unknown): void {
    if (gameState !== this.state) {
      this.state = gameState;
    }

    if (component instanceof BoardComponent) {
      this.handleBoardClick(component, payload as TileClickPayload | undefined);
    }
  }

  private handleBoardClick(component: BoardComponent, payload?: TileClickPayload): void {
    if (!payload || payload.kind !== "tile") {
      return;
    }

    if (!this.selectedStartTile) {
      this.selectedStartTile = { x: payload.tile.x, y: payload.tile.y };
      this.state = GameState.TileSelected;
      component.clearPath();
      component.handleTileSelection(payload.tile);
      component.announcePathStart(payload.tile);
      this.notifyState(component);
      return;
    }

    const start = this.selectedStartTile;
    const goal = { x: payload.tile.x, y: payload.tile.y };
    this.selectedStartTile = null;

    const path = component.calculatePath(start, goal);

    if (path && path.length > 0) {
      component.renderPath(path);
      this.state = GameState.PathShown;
    } else {
      component.clearPath();
      component.showNoPath(start, goal);
      this.state = GameState.Waiting;
    }

    component.clearTileSelection();
    this.notifyState(component);
  }

  private notifyState(component: GameComponent): void {
    component.updateGameState(this.state);
  }
}
