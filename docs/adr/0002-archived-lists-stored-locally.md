# Archived lists move off sync to the computer's local storage

Live Shopping Lists are kept in Chrome's synced storage so they follow the user between computers, but that storage is small (about 100 KB total, 8 KB per item, 512 items). Archived Shopping Lists only grow over time and are rarely needed, so when a list is archived it is moved out of synced storage into the local storage of the computer where it was archived. This keeps sync space for the lists the user is still buying for, at the cost of archived lists being visible only on that one computer.

## Consequences

- An archived list disappears from the user's other computers; this is expected, not data loss.
- A Backup is the only protection for archived lists, so Backups include the computer's archived lists and the user is reminded of this when archiving.
- Because a computer cannot see other computers' archived lists, name uniqueness applies only among Live Shopping Lists. Archived lists may share names; a clash is flagged only when an archived list is restored to Live or a Backup is restored.
- Reversing this later would mean moving users' archived lists back into synced storage, where they may no longer fit.
