import { BoardComponent } from "./components/Board/Board.component.js";
import { HeroComponent } from "./components/Hero/Hero.component.js";
import { GameComponent } from "./components/GameComponent.js";
import { GameController } from "./controllers/GameController.js";

const gameController = new GameController();
GameComponent.registerController(gameController);

customElements.define("hero-component", HeroComponent);
customElements.define("board-component", BoardComponent);
