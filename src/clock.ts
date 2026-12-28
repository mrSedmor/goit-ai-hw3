/** Tells the current time. Tests replace it to control time. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
