// The places of someone's everyday life, checked against official alerts. They say where a person
// lives and where their children are, so they stay on this phone unless shared with a family group.
export const EVERYDAY = ['home', 'work', 'school', 'care'];
export const everyday = (type?: string) => EVERYDAY.includes(type ?? '');
/** Which groups may get a place of this kind. */
export const mayShare = (type: string | undefined, groupKind: string) => !everyday(type) || groupKind === 'Family';
