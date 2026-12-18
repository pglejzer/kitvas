// The checks of the machine kitvas runs on: Node, its packages and the plugin folder.

import { join } from 'node:path';
import { isSupportedNode } from '../../../shared/index.ts';
import { type CheckResult, fail, pass, warn } from '../../domain/check.ts';
import { parseEngines, parseManifest } from '../../domain/manifest.ts';
import type { DoctorInput } from '../input.ts';

/** The running Node against the range `package.json` names. */
export function checkNode(input: DoctorInput): CheckResult {
  const { t } = input;
  const engines =
    parseEngines(input.machine.readText(join(input.pluginRoot, 'package.json'))) ?? '?';
  if (isSupportedNode(input.nodeVersion)) {
    return pass('node', t('doctor.node.ok', { version: input.nodeVersion, engines }));
  }
  return fail(
    'node',
    t('doctor.node.fail', { version: input.nodeVersion, engines }),
    t('doctor.node.fix'),
    'NODE_UNSUPPORTED',
  );
}

/** Every third-party package loads through the shared loader. */
export function checkDeps(input: DoctorInput): CheckResult {
  const { t } = input;
  const { total, missing } = input.machine.packages();
  if (missing.length === 0) return pass('deps', t('doctor.deps.ok', { count: total }));
  return fail(
    'deps',
    t('doctor.deps.fail', { names: missing.join(', ') }),
    t('doctor.deps.fix'),
    'DEPS_MISSING',
  );
}

/**
 * The tool kitvas runs in and the model endpoint behind it, told apart so a report from an
 * experimental setup is known as one. The endpoint's address is never printed.
 */
export function checkAgent(input: DoctorInput): CheckResult {
  const { t, machine } = input;
  const claudeCode = machine.env('CLAUDECODE') === '1';
  const anthropic = (machine.env('ANTHROPIC_BASE_URL') ?? '') === '';
  const sonnet = machine.env('ANTHROPIC_DEFAULT_SONNET_MODEL');
  const found = t('doctor.agent.found', {
    tool: t(claudeCode ? 'doctor.agent.claudeCode' : 'doctor.agent.otherTool'),
    endpoint: t(anthropic ? 'doctor.agent.anthropic' : 'doctor.agent.otherEndpoint'),
  });
  const detail =
    sonnet === undefined || sonnet === ''
      ? found
      : `${found} ${t('doctor.agent.model', { model: sonnet })}`;
  if (claudeCode && anthropic) return pass('agent', detail);
  return warn('agent', detail, t('doctor.agent.fix'));
}

/** The plugin folder reads, its manifest parses and the project is not inside it. */
export function checkPlugin(input: DoctorInput): CheckResult {
  const { t } = input;
  const manifest = parseManifest(
    input.machine.readText(join(input.pluginRoot, '.claude-plugin', 'plugin.json')),
  );
  if (manifest.state === 'unreadable') {
    return fail('plugin', t('doctor.plugin.unreadable'), t('doctor.plugin.fixManifest'));
  }
  if (manifest.state === 'invalid') {
    return fail('plugin', t('doctor.plugin.invalid'), t('doctor.plugin.fixManifest'));
  }
  if (input.insidePlugin) {
    return fail('plugin', t('doctor.plugin.inside'), t('doctor.plugin.fixInside'), 'PLUGIN_FOLDER');
  }
  return pass('plugin', t('doctor.plugin.ok', { version: manifest.version }));
}
