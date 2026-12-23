// Runs one command line: parse, run, print for people or as JSON, map errors to exit codes.

import {
  createTranslator,
  exitCodeOf,
  KitvasError,
  loadMessages,
  loadSettings,
  type Translate,
} from '../shared/index.ts';
import { escapeUnseen, withoutUnseen } from '../shared/values/said.ts';
import { parseCliArgs } from './args.ts';
import type { Command } from './registry.ts';

export type Io = {
  out(text: string): void;
  err(text: string): void;
  cwd: string;
  home: string;
  localesDir: string;
};

function usage(commands: Command[], t: Translate): string {
  const width = Math.max(...commands.map((command) => command.name.length));
  const lines = commands.map((command) => `  ${command.name.padEnd(width)}  ${t(command.summary)}`);
  return [t('cli.usage'), '', t('cli.commands'), ...lines].join('\n');
}

function toKitvasError(cause: unknown): KitvasError {
  if (cause instanceof KitvasError) return cause;
  return new KitvasError('INTERNAL', {
    detail: cause instanceof Error ? cause.message : String(cause),
  });
}

export async function runCli(argv: string[], commands: Command[], io: Io): Promise<number> {
  // Words may hold a stranger's text (a draft of a cloned project), which a terminal must not obey.
  const people = {
    out: (text: string) => io.out(withoutUnseen(text)),
    err: (text: string) => io.err(withoutUnseen(text)),
  };
  let json = argv.includes('--json');
  let t = createTranslator(loadMessages(io.localesDir, 'en'));
  try {
    const args = parseCliArgs(argv);
    json = args.json;
    if (args.help || args.command === undefined) {
      people.out(usage(commands, t));
      return args.help ? 0 : 2;
    }
    const command = commands.find((candidate) => candidate.name === args.command);
    if (!command) {
      throw new KitvasError('USAGE', { detail: t('cli.unknownCommand', { name: args.command }) });
    }
    try {
      const settings = loadSettings({ home: io.home, cwd: io.cwd });
      t = createTranslator(loadMessages(io.localesDir, settings.language));
    } catch (cause) {
      // A command that reports a broken settings file itself keeps the default language.
      if (command.runsWithoutSettings !== true) throw cause;
    }
    const data = await command.run({
      cwd: io.cwd,
      home: io.home,
      positionals: args.positionals,
      flags: args.flags,
      t,
      err: json ? () => undefined : people.err,
    });
    if (json) io.out(escapeUnseen(JSON.stringify({ ok: true, data })));
    else people.out(command.render(data, t));
    const failure = command.failure?.(data);
    if (failure) {
      if (!json) people.err(t(`error.${failure.code}`, failure.params));
      return exitCodeOf(failure.code);
    }
    return 0;
  } catch (cause) {
    const error = toKitvasError(cause);
    const message = t(`error.${error.code}`, error.params);
    if (json)
      io.err(escapeUnseen(JSON.stringify({ ok: false, error: { code: error.code, message } })));
    else people.err(message);
    return exitCodeOf(error.code);
  }
}
