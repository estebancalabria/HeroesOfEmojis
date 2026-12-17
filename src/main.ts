import { BoardComponent } from "./components/Board/Board.component.js";
import { HeroComponent } from "./components/Hero/Hero.component.js";
import { GameComponent } from "./components/GameComponent.js";
import { GameController } from "./controllers/GameController.js";
import { AdventureUI } from "./components/AdventureUI.js";

const gameController = new GameController();
GameComponent.registerController(gameController);

customElements.define("hero-component", HeroComponent);
customElements.define("board-component", BoardComponent);

const board = document.querySelector("board-component");
if (!(board instanceof BoardComponent)) {
  throw new Error("No se encontró el mapa de aventuras.");
}
new AdventureUI(board);
