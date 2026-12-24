# 0175. A draft is not trusted

Date: 2026-12-23. Status: accepted (owner decision).

## Context

A draft is not always the person's own work: it comes with a cloned repository, or from an agent that read a hostile page. The studio opens it, the checks run it, and a guest of a shared draft gets its files. Tried on throwaway projects on Windows:

- An import put the text of any file of the computer into the draft's script.
- The browser of the checks reached the internet and other programs of the computer.
- A link in place of a folder under `.kitvas/` let a build, an upload or a clean-up write and delete in the folder it led to.
- A file name planted in a stamp or a record of the draft made kitvas ask a network share for it, and Windows then hands the share the person's sign-in hash. A planted kit id led a context out of the project.

## Decision

- **The line.** The project and its kits are the person's own code and run as such. A draft is not.
- **What a draft takes in:** the files of its version's `src/`, its kit and installed packages. Any other file is a build error at the import, with its line.
- **Real folders only.** kitvas writes and deletes under `.kitvas/` through no link: `ownPath` holds it for each writer, and a guard test lists the writers that need none. The first folders (`drafts`, `cache`, `trash`) may be links of the person's own, such as to another disk, and so may a kit's folder and its additions. A link inside a version's folder refuses the draft before the build.
- **Names in a draft's records are data.** A stamp that names a network share is no stamp, a picture's name holds no path, a kit's id is an id.
- **The checks' browser has no network.** It resolves the page's own address and nothing else. A browser opens the web only for an address the person gave: a kit's scan, a rework, a comparison.

## Turned down

- **One walk over `.kitvas/` when a command starts.** It took 209 to 448 ms for 43,644 entries, and a running studio would still follow a link made later.
- **Looking for links where a file's hash is made.** Every build asks for the kit's and the project's files there too, and links are normal in those.
- **A stamp sealed with a key of the computer.** A project moved to another computer would build everything again, and the names in it still have to be held.
- **A policy header on the page under check.** It has no rule for a navigation or for WebRTC, and it would change the page that is checked.
- **An offline browser context with routes.** The page's own requests pass through kitvas one by one, and WebRTC passes beside them.

## Consequences

- A draft that imports a file of the project by its path no longer builds. The way in is a kit or its additions. None of the 3,683 draft files of the test bench did it.
- Known limits: a draft open in the studio can still send out what its own page holds, through WebRTC, which no page policy covers. A kit of a cloned project runs like the rest of its code, so it is read before it is used, as any dependency is.
- Windows makes no linked file without extra rights, so the tests put a linked folder in the file's place: the same check refuses both.
