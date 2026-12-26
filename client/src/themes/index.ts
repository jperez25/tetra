/** Looks for the pieces, the grid and cleared rows. Purely visual. */
export const PIECE_THEMES = [{ id: 'classic', name: 'Pebbles' }, { id: 'bomb', name: 'Bombs' }, { id: 'glass', name: 'Crystal liquid' }, { id: 'solid', name: 'Solid blocks' }, { id: 'snake', name: 'Snakes' }, { id: 'mountain', name: 'Mountain' }, { id: 'void', name: 'Void' }, { id: 'retro', name: 'Retro' }] as const;
export const GRID_THEMES = [{ id: 'reef', name: 'Reef' }, { id: 'bunker', name: 'Bunker' }, { id: 'jungle', name: 'Jungle' }, { id: 'mountain', name: 'Mountain' }, { id: 'friendly', name: 'Friendly' }, { id: 'void', name: 'Void' }, { id: 'retro', name: 'Retro' }] as const;
export const CLEAR_THEMES = [{ id: 'bubbles', name: 'Bubbles' }, { id: 'bombs', name: 'Bombs' }, { id: 'mountain', name: 'Mountain' }, { id: 'void', name: 'Void' }, { id: 'retro', name: 'Retro' }] as const;

export type PieceTheme = (typeof PIECE_THEMES)[number]['id'];
export type GridTheme = (typeof GRID_THEMES)[number]['id'];
export type ClearTheme = (typeof CLEAR_THEMES)[number]['id'];
