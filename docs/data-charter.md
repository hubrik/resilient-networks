# Data charter (draft)

**A draft for discussion. No organization has adopted it.** Whoever comes to own the project (decision 2 in the [plan](implementation-plan.md)) needs to agree to it, with legal advice, before it is published as a promise.

## We will never

1. Sell or rent anyone's data, or trade it for anything.
2. Show advertising, or add advertising or tracking code.
3. Give data to insurers, landlords, employers or lenders.
4. Give data to police or government without a court order or a legal duty. We would tell the group first unless the law forbids it.
5. Build a way for us to read what people share with their groups.
6. Pass off a message from anyone else as an official alert.

## We will

1. Collect as little as we can, and say what and why in plain words.
2. Keep the data of Canadian groups in Canada, and tell people before that changes.
3. Let anyone export or delete their own data at any time, without asking us.
4. Publish the code, so these promises can be checked.
5. Tell affected people quickly, and in plain words, if something goes wrong.
6. Ask before any change to this charter, not after.

## First Nations data

Decisions about a Nation's data belong to that Nation. We would follow the OCAP principles (ownership, control, access and possession), and design with Nations that are interested, not for them. That includes the Nation running [its own server](self-hosting.md) if it wants to.

## What is true today, and what is not yet

| Promise | Today |
| --- | --- |
| No advertising or tracking code | True |
| The server cannot read shared content | True by design and tested; not independently reviewed |
| Export and delete in the app | True. Organizers can also export what the group shares |
| Data stays in Canada | The database is in Canada. Sign-in code emails, only for people who add an email, go through Resend in the United States, which keeps the address and the email for 30 days. Notifications pass through Expo, Apple and Google, with no names or details. Online assistant questions, if someone turns that on, go to Anthropic |
| A log of what organizers did, which every member can see | True, but a modified app could leave its own actions out |
| Named stewards, and deleting a whole group for everyone | Not built |
| Self-hosting | Possible with your own build of the app |

## Questions to settle

- Who signs this, and who can change it?
- How do members of a group raise a concern, and who answers?
- Who is the privacy contact named in the app?
