import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import type { PolicyPack, PromptModule } from '../domain/types.js';
import { defaultPolicyPack, defaultPromptModule } from './default-policy.js';

const policySchema = z.custom<PolicyPack>();
const promptSchema = z.custom<PromptModule>();

function resolvePolicyPath(version: string): string {
  return fileURLToPath(new URL(`./packs/${version}.json`, import.meta.url));
}

function resolvePromptPath(version: string): string {
  return fileURLToPath(new URL(`./prompts/${version}.json`, import.meta.url));
}

export function loadPolicyPack(version: string): PolicyPack {
  const filePath = resolvePolicyPath(version);
  if (!fs.existsSync(filePath)) {
    return defaultPolicyPack;
  }
  return policySchema.parse(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}

export function loadPromptModule(
  policyVersion: string,
  explicitVersion?: string
): PromptModule {
  const resolvedVersion =
    explicitVersion ??
    (policyVersion === defaultPromptModule.policyVersion
      ? defaultPromptModule.version
      : undefined);
  if (!resolvedVersion) {
    throw new Error(
      `No prompt module bound to policy version: ${policyVersion}`
    );
  }

  const filePath = resolvePromptPath(resolvedVersion);
  if (!fs.existsSync(filePath)) {
    return defaultPromptModule;
  }
  return promptSchema.parse(JSON.parse(fs.readFileSync(filePath, 'utf8')));
}
