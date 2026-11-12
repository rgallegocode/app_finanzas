// Tipos mínimos de Google Identity Services (token client) que usa la app.
declare namespace google.accounts.oauth2 {
  interface TokenResponse {
    access_token: string;
    expires_in: number;
    scope: string;
    error?: string;
    error_description?: string;
  }
  interface ClientConfigError {
    type: 'popup_failed_to_open' | 'popup_closed' | 'unknown';
    message?: string;
  }
  interface TokenClient {
    requestAccessToken(overrides?: {
      prompt?: '' | 'none' | 'consent' | 'select_account';
      login_hint?: string;
    }): void;
  }
  function initTokenClient(config: {
    client_id: string;
    scope: string;
    callback: (response: TokenResponse) => void;
    error_callback?: (error: ClientConfigError) => void;
    login_hint?: string;
  }): TokenClient;
  function hasGrantedAllScopes(response: TokenResponse, scope: string): boolean;
  function revoke(token: string, done?: () => void): void;
}
