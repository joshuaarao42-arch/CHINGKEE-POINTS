/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 'local' (default, demo data in localStorage) or 'http' (real backend). */
  readonly VITE_API_MODE?: 'local' | 'http';
  /** Base URL of the backend when VITE_API_MODE=http, e.g. https://api.chingkeetea.com */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
