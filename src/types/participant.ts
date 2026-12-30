export interface Participant {
  id: string;
  name: string;
  avatar_url: string;
  device_fingerprint: string;
  created_at: string;
}

export interface WishItem {
  id: number;
  author: string;
  text: string;
}

export interface WishesPayload {
  eventTitle: string;
  duplicateFactor: number;
  wishes: WishItem[];
}

export type StageScene = 1 | 2 | 3 | 4;
