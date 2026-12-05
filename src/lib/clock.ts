/** The moment `seconds` ago. Kept out of components so render code stays free of impure calls. */
export const ago = (seconds: number) => new Date(Date.now() - seconds * 1000);
