export enum GameState {
  Waiting = 'Waiting',
  HeroSelected = 'HeroSelected',
  HeroMoving = 'HeroMoving',
  PathShown = 'PathShown',
}

export type GameStatus = {
  current: GameState;
};
