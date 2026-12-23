// A door in a process of its own, for the test that tries to end that process.

import { openTestDoor } from './door-setup.ts';

const { door, invite } = await openTestDoor();
process.on('disconnect', () => process.exit());
process.send?.({ port: door.port, passes: [invite('Anna'), invite('Piotr')] });
