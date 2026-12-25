import type { Plugin, Ref } from 'vue';

export * from './components/index.js';
export declare function createWidgets(options?: { theme?: string }): Plugin;
export declare function useTinyNotices(): { count: Ref<number>; add: () => void };
export declare function tinyNotify(text: string): () => void;
