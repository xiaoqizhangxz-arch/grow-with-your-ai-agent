import path from 'node:path';
import type { HostAdapter, HostProjectionSurface } from '../domain/types.js';
import {
  readProjectionSurfaces,
  renderPatches,
  renderReviewBlocks,
  writeApprovedProjection
} from './base.js';

export const codexAdapter: HostAdapter = {
  name: 'codex',
  describeCapabilities() {
    return [
      'markdown review rendering',
      'local file discovery',
      'approved writeback'
    ];
  },
  discoverPaths(cwd: string): HostProjectionSurface {
    return {
      userPath: path.join(cwd, 'USER.md'),
      agentsPath: path.join(cwd, 'AGENTS.md'),
      memoryPath: path.join(cwd, 'MEMORY.md')
    };
  },
  readProjectionSurfaces,
  renderReviewBlocks,
  renderPatches,
  writeApprovedProjection,
  async persistHostMetadata(cwd: string) {
    return { cwd, host: 'codex' };
  }
};
