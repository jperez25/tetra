import { cheeseMode } from './cheese';
import { marathonMode } from './marathon';
import { sprintMode } from './sprint';
import type { ModeDef } from './types';

export const MODES: ModeDef[] = [marathonMode, sprintMode, cheeseMode];
export type { ModeChoice, ModeDef } from './types';
