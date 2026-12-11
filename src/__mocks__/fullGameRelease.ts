import { releaseFullGame } from '../constants/release';

// Tests cover the whole game on main; release-gate tests call restoreRelease() to check this release
beforeEach(releaseFullGame);
