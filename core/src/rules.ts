/** Every tunable number lives here, so playtesting changes stay in one file. */
export interface Rules {
  width: number;
  height: number;
  /** Rows above the visible board where pieces spawn. */
  hiddenRows: number;
  nextCount: number;

  /** Moves a mode may take away. */
  pocket: boolean;
  hardDrop: boolean;
  ghost: boolean;
  wallKicks: boolean;
  /** Deal in shuffled bags of 7; off, every piece is drawn at random. */
  bag: boolean;

  gravityMs: number;
  /** Gravity gets this much faster every `rowsPerLevel` cleared rows. 0 = constant. */
  gravityStepMs: number;
  minGravityMs: number;
  rowsPerLevel: number;

  lockDelayMs: number;
  /** Moves/rotations that may restart the lock delay before the piece commits. */
  maxLockResets: number;

  /** Pieces carrying a pearl in each bag of 7. */
  pearlsPerBag: number;
  pearlsPerSurge: number;
  surgeRows: number;
  surgeJunk: number;

  /** Indexed by rows cleared at once (0-4). */
  rowScore: number[];
  chainScore: number;
  softDropScore: number;
  hardDropScore: number;

  /** Junk sent, indexed by rows cleared at once (0-4). */
  rowJunk: number[];
  /** Extra junk, indexed by chain length (0 = first clear). Last entry repeats. */
  chainJunk: number[];
  /** Bonus for a clear that leaves the board completely empty (a perfect clear). */
  perfectClearScore: number;
  perfectClearJunk: number;
  /** Whether your attacks first cancel junk waiting to land on you. */
  junkCancels: boolean;
}

export const DEFAULT_RULES: Rules = {
  width: 10,
  height: 20,
  hiddenRows: 4,
  nextCount: 3,

  pocket: true,
  hardDrop: true,
  ghost: true,
  wallKicks: true,
  bag: true,

  gravityMs: 800,
  gravityStepMs: 60,
  minGravityMs: 80,
  rowsPerLevel: 10,

  lockDelayMs: 500,
  maxLockResets: 15,

  pearlsPerBag: 2,
  pearlsPerSurge: 5,
  surgeRows: 2,
  surgeJunk: 2,

  rowScore: [0, 100, 300, 500, 800],
  chainScore: 50,
  softDropScore: 1,
  hardDropScore: 2,

  rowJunk: [0, 0, 1, 2, 4],
  chainJunk: [0, 1, 1, 2, 2, 3],
  perfectClearScore: 3000,
  perfectClearJunk: 6,
  junkCancels: true,
};
