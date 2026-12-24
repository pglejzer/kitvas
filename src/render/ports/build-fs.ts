// The files a build reads and writes. All paths are absolute.

export interface BuildFs {
  exists(path: string): boolean;
  /** Files under a folder, recursive, relative with forward slashes, sorted. Empty when missing. */
  listFiles(dir: string): string[];
  /**
   * The first link (a symbolic link or a Windows junction) at `dir` or anywhere under it;
   * `undefined` when every file and folder there is a real one.
   */
  linkIn(dir: string): string | undefined;
  readBytes(file: string): Uint8Array;
  /** The file's content as a SHA-256 in hex; `null` when it is missing or no file. */
  digest(file: string): string | null;
  /** `undefined` when the file is missing. */
  readText(file: string): string | undefined;
  /** Creates parent folders. */
  writeText(file: string, text: string): void;
  /** Removes a file or a folder. Does nothing when it is missing. */
  remove(path: string): void;
  /**
   * Brings the files under `to` level with those under `from`: copies what is new or differs,
   * deletes what `from` no longer has, never removes the folder. A missing `from` holds no files.
   */
  syncDir(from: string, to: string): void;
  /** Copies one file, creating parent folders. Does nothing when the source is missing. */
  copyFile(from: string, to: string): void;
}
