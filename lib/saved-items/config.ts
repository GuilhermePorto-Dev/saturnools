export const SAVED_ITEMS_TABLE = "user_saved_items";
export const SAVED_ITEMS_BUCKET = "saved-items";
export const FREE_SAVED_ITEMS_LIMIT = 5;

export const SAVED_ITEM_TYPES = ["text", "image", "audio", "qr_code", "file"] as const;
export type SavedItemType = (typeof SAVED_ITEM_TYPES)[number];

export type SavedItemInput = {
  toolId: string;
  name: string;
  type: SavedItemType;
  content?: string | null;
  file?: Blob | File | string | null;
  fileName?: string;
  metadata?: Record<string, unknown>;
  category?: string | null;
};
