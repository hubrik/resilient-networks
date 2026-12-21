# Running your own server

For a Nation, municipality, regional district or community that wants to hold its own data. The server is [Supabase](https://supabase.com/docs/guides/self-hosting), which is open source, plus the files in `supabase/`. It never holds the keys to what people share, so whoever runs it can see who is in which group and when messages are sent, but not what they say. See [security.md](security.md).

**These steps have been tried only against a local test server, not a public self-hosted one.** Have someone who runs servers do this, and test it with a small group first.

## What you need

- A server in the place you want the data to live, with a domain name and HTTPS
- Someone responsible for updates, backups and security notices
- An email (SMTP) sender, if people may add an email account
- Your own build of the app. An app talks to one server, which is set when it is built. A group cannot yet choose its own server inside the app.

## Steps

1. Set up Supabase by its self-hosting guide. Change every default password and key.
2. Apply everything in `supabase/migrations`, in order. On a new server nothing is lost. On one that has been used, read `20261221033048_encrypted_groups_and_invites.sql` first: it deletes unencrypted data.
3. Turn on anonymous sign-ins, and allow 300 an hour so that a whole meeting can join from one Wi-Fi address.
4. Deploy the functions in `supabase/functions`: `notify`, and `ask` if you want the online assistant.
5. Check that `pg_cron` is running. It deletes expired messages every hour. Without it, run `select private.purge_expired();` on your own schedule.
6. Build the app with `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_KEY` set to your server. Use the publishable key, never the secret one.
7. Run `npm run test:server` against a local copy before each update.

## What still leaves your server

- **Notifications** go through Expo, Apple and Google. They carry one fixed sentence and no names.
- **The online assistant**, if you turn it on, sends questions to Anthropic. Leave out `ANTHROPIC_API_KEY` to keep it off.
- **Official alerts** are fetched by each phone from the agencies, not through your server.

## Moving a group to another server

There is no button for this yet. Phones keep their own copy of what they received, but each person must install the new build and join a new group there. Agree on a date, and keep paper contact lists until everyone has moved.

## If the server is lost

Guides, plans, contacts, documents and the Emergency screens keep working. Check-ins wait on each phone for up to two days, and text messages still work. Back up the database all the same: without it, groups have to be made again.
