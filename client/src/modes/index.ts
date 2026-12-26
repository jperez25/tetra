import { cheeseMode } from './cheese';
import { marathonMode } from './marathon';
import { retroMode } from './retro';
import { sprintMode } from './sprint';
import { survivalMode } from './survival';
import type { ModeDef } from './types';
import { ultraMode } from './ultra';

export const MODES: ModeDef[] = [marathonMode, sprintMode, ultraMode, retroMode, survivalMode, cheeseMode];
export type { ModeChoice, ModeDef } from './types';
