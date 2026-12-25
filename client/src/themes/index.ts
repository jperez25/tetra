/** Looks for the pieces and the grid. Purely visual. */
export const PIECE_THEMES = [{ id: 'classic', name: 'Pebbles' }, { id: 'bomb', name: 'Bombs' }, { id: 'glass', name: 'Crystal liquid' }, { id: 'solid', name: 'Solid blocks' }] as const;
export const GRID_THEMES = [{ id: 'reef', name: 'Reef' }, { id: 'bunker', name: 'Bunker' }] as const;

export type PieceTheme = (typeof PIECE_THEMES)[number]['id'];
export type GridTheme = (typeof GRID_THEMES)[number]['id'];
