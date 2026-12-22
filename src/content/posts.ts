// Ready-made starts for common posts. The gaps are there to be filled in.
import type { PostType } from '../lib/core/news.ts';

export const STARTERS: { label: string; type: PostType; title: string; body: string }[] = [
  { label: 'Road closed', type: 'update', title: 'Road closed: ', body: 'Where:\nSince:\nAnother way:\nWhere this comes from:' },
  { label: 'Supplies available', type: 'update', title: 'Available now: ', body: 'Where:\nWhen:\nBring:' },
  { label: 'Volunteers needed', type: 'help', title: 'We need people to ', body: 'When:\nWhere:\nHow many people:\nBring:' },
  { label: 'Place open', type: 'update', title: 'Open now: ', body: 'Where:\nUntil:\nWhat is there:' },
  { label: 'Meeting summary', type: 'know', title: 'What we decided on ', body: 'We decided:\n\nWho will do what:\n\nNext meeting:' },
];
