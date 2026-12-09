/// <reference types="vite/client" />

declare module 'virtual:medclash-assets' {
  export const HAS_REAL_DATA: boolean;
  export const CYPHER_SOURCE: string;
  export const GRAPH_CYPHER: string;
  export const EXPORT_STATS: Record<string, unknown> | null;
  export const SHARED_QUERIES: Record<string, string>;
  export const QUERY_SOURCES: Record<string, string>;
}

declare module '@relate/relate-wasm/relate_bg.wasm?url' {
  const url: string;
  export default url;
}
