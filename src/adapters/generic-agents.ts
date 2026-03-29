import path from 'node:path';
import type { HostAdapter, HostProjectionSurface } from '../domain/types.js';
import {
  readProjectionSurfaces,
  renderPatches,
  renderReviewBlocks,
  writeApprovedProjection
} from './base.js';

export const genericAgentsAdapter: HostAdapter = {
  name: 'generic_agents',
  describeCapabilities() {
    return [
      'AGENTS.md convention',
      'markdown review rendering',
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
    return { cwd, host: 'generic_agents' };
  }
};
