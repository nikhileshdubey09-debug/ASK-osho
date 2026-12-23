export type MessageRole = 'user' | 'assistant';

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export interface SavedQuote {
  id: string;
  text: string;
  question?: string;
  createdAt: number;
}

export type QuoteTheme = 'paper' | 'dusk' | 'saffron';
