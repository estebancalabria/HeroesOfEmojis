import type { GameController } from '../controllers/GameController.js';
import type { GameState } from '../models/game-state.model.js';

export type GameClickPayload = unknown;

export abstract class GameComponent extends HTMLElement {
  private static controller: GameController | null = null;

  protected get controller(): GameController {
    if (!GameComponent.controller) {
      throw new Error('GameController has not been registered.');
    }
    return GameComponent.controller;
  }

  static registerController(controller: GameController): void {
    GameComponent.controller = controller;
  }

  connectedCallback(): void {
    this.addEventListener('click', this.handleClick as EventListener);
    this.controller.registerComponent(this);
  }

  disconnectedCallback(): void {
    this.controller.unregisterComponent(this);
    this.removeEventListener('click', this.handleClick as EventListener);
  }

  updateGameState(_state: GameState): void {
    // Optionally overridden by subclasses
  }

  protected createClickPayload(_event: Event): GameClickPayload {
    return undefined;
  }

  private handleClick = (event: Event): void => {
    const payload = this.createClickPayload(event);
    this.controller.click(this.controller.getState(), this, payload);
  };
}
