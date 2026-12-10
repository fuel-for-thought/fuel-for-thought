export const REPLY_WORD_LIMIT = 100;

export const countWords = text => text.trim().split(/\s+/u).filter(Boolean).length;
