/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_PRICES_URL?: string;
  /** Idioma inicial si el usuario no ha elegido uno: 'es' o 'en'. */
  readonly VITE_DEFAULT_LANG?: string;
  readonly PACKAGE_VERSION?: string;
}
