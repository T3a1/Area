import { useLocales } from 'expo-localization';

const en = {
  serverAddress: 'Server address',
  serverAddressHint: 'e.g. http://10.0.2.2:8080',
  save: 'Save',
  saved: 'Saved',
  invalidUrl: 'The address must start with http:// or https://',
  ping: 'Ping the server',
  pinging: 'Pinging…',
  pingOk: 'Server reachable: {status}',
  pingError: 'Server unreachable: {error}',
  login: 'Log in (OAuth)',
  oauthOk: 'Redirect received, code: {code}',
  oauthCancel: 'Login cancelled',
  oauthError: 'Login failed: {error}',
};

type Strings = typeof en;

const fr: Strings = {
  serverAddress: 'Adresse du serveur',
  serverAddressHint: 'ex. http://10.0.2.2:8080',
  save: 'Enregistrer',
  saved: 'Enregistré',
  invalidUrl: "L'adresse doit commencer par http:// ou https://",
  ping: 'Tester le serveur',
  pinging: 'Test en cours…',
  pingOk: 'Serveur joignable : {status}',
  pingError: 'Serveur injoignable : {error}',
  login: 'Se connecter (OAuth)',
  oauthOk: 'Redirection reçue, code : {code}',
  oauthCancel: 'Connexion annulée',
  oauthError: 'Échec de la connexion : {error}',
};

const tables: Record<string, Strings> = { en, fr };

export type StringKey = keyof Strings;

/** Returns a translator that follows the system language (re-renders when it changes). */
export function useT() {
  const [locale] = useLocales();
  const table = tables[locale.languageCode ?? 'en'] ?? en;
  return (key: StringKey, params: Record<string, string> = {}) =>
    table[key].replace(/\{(\w+)\}/g, (_, name: string) => params[name] ?? '');
}
