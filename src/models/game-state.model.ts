export enum GameState {
  Waiting = 'Waiting',
  HeroSelected = 'HeroSelected',
  PathShown = 'PathShown',
}

export type GameStatus = {
  current: GameState;
};
