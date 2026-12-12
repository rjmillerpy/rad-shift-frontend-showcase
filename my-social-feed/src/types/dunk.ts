/** A ratio moment to play once (backend app/posts/ratio.py). */
export interface Dunk {
  key: string;
  kind: "ratioed" | "you_ratioed";
  post_id: number;
  post_text: string;
  post_author: string;
  /** Your winning reply, when you ratioed someone. */
  reply_text: string | null;
}
