// What kitvas needs to know about the machine it runs on.

/** The system's facts as the code that asks about them is given them (tests hand in their own). */
export type Host = {
  platform: string;
  /** `os.release()`: Darwin's version on macOS, the kernel's on Linux and WSL. */
  release: string;
  env: Record<string, string | undefined>;
};

/** WSL 1 and 2 name Microsoft in the kernel's version; the distro's name is set in its shells. */
export const isWsl = (host: Pick<Host, 'release' | 'env'>): boolean =>
  /microsoft/i.test(host.release) || host.env.WSL_DISTRO_NAME !== undefined;
