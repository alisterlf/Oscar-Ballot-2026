/** Where TMDB keeps the images of one Edition. Only the end of each address is saved. */
export interface Images {
  /** By Film id. */
  films: Record<string, string>;
  /** Photos of the people nominated for acting and Directing, by Nominee id. */
  nominees: Record<string, string>;
}

/** Wide enough for the largest poster on a phone with a sharp screen. */
export const imageAddress = (end: string) => `https://image.tmdb.org/t/p/w342${end}`;
