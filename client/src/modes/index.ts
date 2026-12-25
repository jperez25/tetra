import { cheeseMode } from './cheese';
import { marathonMode } from './marathon';
import { oldSchoolMode } from './oldschool';
import { retroMode } from './retro';
import { sprintMode } from './sprint';
import { survivalMode } from './survival';
import type { ModeDef } from './types';
import { ultraMode } from './ultra';

export const MODES: ModeDef[] = [marathonMode, sprintMode, ultraMode, retroMode, survivalMode, oldSchoolMode, cheeseMode];
export type { ModeChoice, ModeDef } from './types';
