# Security and privacy design

For reviewers. It says what is protected, from whom, and what is not. **It has not been independently reviewed.** The plan calls for that before expanding beyond Heddlestone.

## What the server can and cannot see

| Cannot read | Can see |
| --- | --- |
| Check-in text and status, names people chose, household plan and kit, roll calls, who is helping whom, paper members, locations, timed check-ins, and shared lists (skills, needs, pantry, meetings with who is coming and what was decided, buddies, practice drills, organizer messages and the answers to them, readiness, what was learned, a group's setup steps and to-do list, with who is doing what, and everything in an organizers' room) | Which account is in which group, who is an organizer, and which organizers are in the room |
| Group name and purpose, unless a short code or poster is made (then it stores the group's name as the label) | Group kind and size, when messages are sent and how big they are |
| Private keys, the 12 words, invitation secrets in QR codes and links | Email address, if one is added; notification tokens; IP addresses, as with any server |

`tests/sync.test.ts` ("nothing readable reaches the server") dumps every table after a full session and searches it for each private value.

## How it works

- **Identity.** 16 random bytes made on the phone, kept in the Keychain or Keystore (this device only). An X25519 key (receiving) and an Ed25519 key (signing) are derived from it. The same 16 bytes are the 12-word recovery kit.
- **Group key.** Random, one per *epoch*, XChaCha20-Poly1305. It is sealed to each member and signed by the sender. When someone leaves or is removed, an organizer's phone makes a new key for those who remain. Until then the server refuses to give the removed person anything new.
- **Messages.** Encrypted with the group key and signed by the author, bound to the group, epoch, author and message id. A member cannot write as someone else, and the server cannot move or replay a message elsewhere.
- **Who gets the group key.** The server's member list is not enough. A phone hands the key only to someone shown to be in the group: they wrote a signed message with the key, a member checked their invitation and vouches for them in the group, or the person accepted their keys by hand. A server that adds an account to a group gets nothing to read.
- **Whose group key is accepted.** The same care the other way: whoever makes a key can read what is written with it. A phone takes a key only from its own account, the person who invited it, or someone already shown to be in the group, or when one of those has written a signed message with it. A new phone set up with the 12 words knows nobody yet, so it starts from its own earlier messages, and from a note each phone keeps in the group, sealed for its owner alone, of whom it trusts there. A key from anyone else waits, and nothing is sent with it.
- **Key pinning.** A phone remembers each person's keys. If the server later presents different ones, nothing is sent to them until the person accepts. Scanning in person verifies, and both phones show the same pictures. Only the server's list or an invitation can raise a change of keys. A member who vouches with different keys is ignored, so no one can hide another person's messages.
- **Invitations.** The secret is in the QR code or link. The server stores only a hash. The inviter's keys travel in the code, so a scanned invitation does not trust the server for keys. Short codes are 10 characters (about 50 bits) and last at most 30 days. Wrong guesses are limited for each account and for everyone together, so making many accounts does not help.
- **On the phone.** SQLCipher, with a random key in secure storage. **Expo Go cannot encrypt**; the privacy screen says so there. Photos of documents, belongings and damage are stored inside it; damage photos added by older versions are ordinary files in the app's private folder. Android backup is off.
- **Location.** Off for every group until turned on, roughly (two decimals, about a kilometre) or exactly; rounding happens before encryption. Sent only while Emergency or a timed check-in is open. Closing it, or turning the switch off, replaces the stored location with an empty one. Phones and the server delete locations after three days.
- **Timed check-ins.** The deadline is an encrypted message, and each recipient's phone keeps the time itself. Phones send back an encrypted receipt, so the person can see who would be told. The server never learns that there is a deadline.
- **Shared lists.** Every phone checks who may change what: people edit their own entries, organizers set meetings, setup steps and the to-do list, and may take an entry down but not reword it, and anyone may edit the pantry. Members answer a task ("I'll do this", "This is done") in their own name. Every member can read what organizers write in setup, so its tasks never ask for the names of people who need help. A modified app cannot get around this on other people's phones.
- **Groups where only organizers see members.** The default for an organization, a city or a region, and a choice for a community. It is set before the first invitation and cannot change after it. The invitation carries it, so someone sees who will see them before they join, even offline. Versions from before this cannot read such an invitation, and need the short code or an update. Organizations have no location sharing.
- **Handing over.** An organizer can step down and stay as a member. The server does it only for the person asking, and refuses the last organizer, even when two ask at once. Their invitations stop working. It keeps the number of the last message they wrote as an organizer: phones accept their organizer entries up to that number and refuse later ones, so nothing is lost for a phone that was offline. Their phone sends everything it has before it asks. In a group where only organizers see members, their phone then forgets the members and what they sent.
- **The organizers' room.** Notes, drafts of news, and people who may need help, for organizers only. It is a second group inside the group, with its own key and member list, so nothing in it ever uses a key that a member holds.
  - The server lets only active organizers of the group into its room, however they are added, and refuses invitations to it. Someone who steps down, leaves, is removed or deletes their account is out in the same moment. The room then gets a new key, and their phone forgets what was in it.
  - The organizer who opens the room says so in a signed message in the group, with the room's id. Phones take a group for the room only on that word, never the server's, and a group a phone already has never turns into one. They take the room's first key only from an organizer they already trust in the group.
  - The key goes only to organizers whom someone in the room let in by name. A server that calls a member an organizer gets them nothing. After each change of key, phones ignore older words about who may have it, so someone who has left cannot be brought back by listing them again.
  - Phones refuse to send room entries to the group, and ignore any that arrive there.
  - Everyone in the group can see that a room was opened. `tests/room.test.ts` tries every way in that we know of, with an ordinary member's phone, with a former organizer's phone and old keys, and with a server that lies.
- **Linked groups.** A neighbourhood can link to its community or city, and a community to its city. The server does not know that two groups are linked. An organizer who is in both is the link.
  - **Going up:** only the smaller group's name and three numbers (safe, need help, no word yet), and only after an organizer turns it on. Each organizer who is in both groups answers for their own phone, once for each larger group, so a colleague who changes the link cannot make it send elsewhere. The phone that sends writes the record that every member can see. Nothing is sent for fewer than five people. The numbers are taken back when it is turned off, when the link ends, or when that organizer steps down or leaves. Phones in the larger group drop totals from anyone who is no longer in it.
  - **Going down:** nothing passes by itself. An organizer reads each post and chooses to pass it on, and it says where it came from.
  - Families, friends and workplaces cannot link.
- **When an organizer is gone.** Meetings, places, tasks, news and setup belong to the group. One remaining organizer's phone sends them again in its own name, so people who join later can read them. The record of what organizers did is never taken over.
- **Messages from organizers.** Only organizers can write them, and every phone labels them "From an organizer. Not an official alert."
- **Group readiness.** Off until someone turns it on. Each person's share, to the nearest 10%, goes encrypted to the group's phones. The app shows only the average of three or more people, but a modified app could read one person's number.
- **Online assistant.** Off until someone turns it on, and only in builds where it is set up. Questions go in readable form to our server and to Anthropic, without the account id. We keep only a daily count for each account. Danger and questions about current orders are answered on the phone and never sent. An answer that cites none of the app's guides, or that claims to know about an order, is thrown away.
- **Official alerts.** Fetched directly from the agencies over HTTPS for the whole region, never for a precise place. Whether an alert covers the phone is worked out on the phone. There is no way for a person or organizer to post one.
- **Home screen widget.** Only opens Emergency. It holds and shows nothing about the person.
- **Phone to phone.** With no signal, phones can pass on the same sealed envelopes the server holds, by QR code, or by Bluetooth if the person turns that on ([design](phone-to-phone.md)). Over Bluetooth, phones only ever send sealed envelopes and tags; anyone nearby can see that a phone running the app is there, but not who. A carrier outside the group cannot read or change them. Carrying for strangers is off unless the person turns it on, or scans someone's code on purpose. The list of envelopes a phone offers uses tags that change with every exchange. When a carrier reaches the server, it can only add envelopes from active members, never replace one.
- **Notifications.** Each account can wake its groups' phones at most 30 times an hour. Always the same sentence. Reminders the phone sets for itself never name another person.

## Threat model

To be reviewed at each phase.

| What could happen | What limits it | What is left |
| --- | --- | --- |
| **A phone is lost or stolen** | Encrypted database, key in the phone's secure storage, optional app lock. An organizer can remove the person, which changes the group key | Someone who can unlock the phone sees everything, unless app lock is on. The emergency card can be opened without app lock if its owner chose that |
| **A curious or careless organizer** | Organizers see no more than members do, apart from who is waiting to join. They cannot change others' words. A log that every member can see lists removals, approvals, new organizers and entries taken down | They choose who joins. They can take down entries, and can export the group's names and phone numbers. A modified app could leave its own actions out of the log |
| **An abusive partner or ex-partner** | No search by name or number. Location is off by default, for each group. Leaving and blocking are immediate. Notifications carry no names | Someone in a shared group sees check-ins. Someone with the unlocked phone, or the 12 words, can act as its owner. People at risk should talk to a support worker first |
| **The server is broken into** | Content is encrypted between phones. Invitation secrets are stored as hashes. Adding an account to a group does not get it the key | Group membership and timing, email addresses and notification tokens would leak. Someone could delete data or stop delivery |
| **The server lies about someone's keys** | QR codes and links carry the inviter's keys. Changed keys are refused until accepted | Short codes trust the server the first time. Compare pictures in person |
| **Fake alerts** | Only the agencies' feeds fill Official alerts. Organizer messages are labelled | A member can still write false things in a group. A notice can be mistaken for an order by someone in a hurry |
| **A practice is mistaken for the real thing** | Practice cards and answers say PRACTICE, and never become real check-ins | Someone glancing at a phone may still be alarmed. Tell the group before a drill |
| **A government request** | We hold little that is readable, and data expires | Membership and timing could be handed over under a court order |
| **A bad update to the app** | The code is open, and dependencies are locked to exact versions | People trust whoever signs the app. Two people should approve each release |

## Known limits

- **Totals are one organizer's word.** The app on their phone counts, but a modified app could send any number. The larger group sees who sent it. Watching the numbers change one at a time, someone who knows a small group well might guess who answered. In a community where members see each other, every member sees the totals. In a city or region, only organizers do. If everyone in a small group gives the same answer, the total says how each of them is. When another organizer turns totals off, the last numbers are taken back once the phone that sent them next connects, and are hidden after seven days.
- **Who is an organizer is the server's word.** A server that works together with a member of the group could call that member an organizer. Phones would then accept what they write as an organizer, and a key they made for the room. Neither can do it alone.
- **The organizers' room trusts the person who lets someone in.** The app shows who the server says is an organizer, and asks before letting them in. An organizer in the room can always repeat, copy or photograph what is there. "Export my data" on an organizer's phone includes it, readable. The export of a group does not.
- **What only a departing organizer had read is lost.** If nobody else has opened the room when the last person in it leaves or steps down, its contents go. The app says so before stepping down.
- **Stepping down in a group where only organizers see members** hides what that organizer wrote from the server's answers to members. A phone that was offline gets it once another organizer's phone has sent it again.
- **A phone that already has something keeps it.** Stepping down does not take back what the person could see until then.
- **Metadata.** The server knows group membership and timing.
- **A timed check-in is only as good as its delivery.** A phone that has not opened the app since it was started will not raise the alarm, which is why the screen lists whose phones have it.
- **Alerts are not signed by us.** The plan proposed a server that signs them. Going straight to the agencies avoids running one and trusting it, but relies on HTTPS and on their feeds keeping the same format. If a feed changes, the app says it could not check.
- **A new key can wait.** If the only phone that could pass on a group key belongs to someone this phone has no reason to trust yet, it waits until the inviter, or someone else it knows, next connects. Messages stay on the phone until then. A server that hands out a false key can stop a group's messages this way, as it can by deleting them, but not read them.
- **Short codes trust the server more** than QR codes or links, because the inviter's key comes from the server, and the server could work out a code from its hash and pose as the person who typed it. Verify in person when it matters.
- **Members on older versions** are not handed new group keys until they update, because older versions do not prove they hold the key.
- **No forward secrecy within an epoch.** Someone who gets a group key can read that epoch's stored messages (check-ins are kept 30 days). MLS is the planned path for very large groups.
- **The library is noble** (pure TypeScript), not native libsodium as the plan named. An earlier version, 1.0, was audited in 2024; this app uses 2.5. It uses the same algorithms, and tests check that each opens the other's output. JavaScript cannot promise constant-time behaviour or wipe keys from memory.
- **Phone transfer** shows keys as QR codes on screen. Anyone filming it gets them.
- **Export** is a readable, unencrypted file, on purpose.
- **A member can always** screenshot or repeat what they were sent.

## Running the checks

`npm test` runs the crypto, backup and migration tests. `npm run test:server` also runs simulated phones against a local Supabase. GitHub runs both on every pull request and every change to `main`, with a throwaway server and no secrets.
