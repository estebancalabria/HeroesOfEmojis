export enum GameState {
  Waiting = 'Waiting',
  TileSelected = 'TileSelected',
  PathShown = 'PathShown',
}

export type GameStatus = {
  current: GameState;
};
