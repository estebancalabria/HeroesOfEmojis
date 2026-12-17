import { GameComponent } from "../GameComponent.js";
import { GameState } from "../../models/game-state.model.js";
import type { Hero } from "../../models/hero.model.js";

export type HeroClickPayload = {
  kind: "hero";
  hero: Hero;
};

export class HeroComponent extends GameComponent {
  private hero: Hero | null = null;

  connectedCallback(): void {
    super.connectedCallback();
    this.style.position = "absolute";
    this.style.display = "flex";
    this.style.alignItems = "center";
    this.style.justifyContent = "center";
    this.style.pointerEvents = "auto";
    this.style.cursor = "pointer";
    this.style.userSelect = "none";
    this.style.fontFamily = "Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
    this.style.transition = "transform 0.1s ease, filter 0.1s ease, left 0.5s linear, top 0.5s linear";
    this.style.fontSize = "28px";
    this.renderHero();
  }

  setHero(hero: Hero): void {
    this.hero = hero;
    this.renderHero();
    this.updateGameState(this.controller.getState());
  }

  updateGameState(state: GameState): void {
    if (!this.hero) return;
    const isSelected = this.controller.isHeroSelected(this.hero.id);
    const isMoving = state === GameState.HeroMoving && isSelected;

    this.style.outline = isSelected ? "2px solid #ffd700" : "";
    this.style.outlineOffset = isSelected ? "-2px" : "";
    this.style.filter = isSelected ? "drop-shadow(0 0 6px rgba(255, 215, 0, 0.6))" : "";
    this.style.pointerEvents = isMoving ? "none" : "auto";
    this.style.cursor = isMoving ? "default" : "pointer";
    if (isMoving) {
      this.classList.add("board__hero--moving");
    } else {
      this.classList.remove("board__hero--moving");
    }
  }

  getHeroId(): string | null {
    return this.hero ? this.hero.id : null;
  }

  protected createClickPayload(): HeroClickPayload | undefined {
    if (!this.hero) return undefined;
    return { kind: "hero", hero: this.hero };
  }

  private renderHero(): void {
    if (!this.hero) return;
    this.textContent = this.hero.emoji;
    this.dataset.heroId = this.hero.id;
  }
}
