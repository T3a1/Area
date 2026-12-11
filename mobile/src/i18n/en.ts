/** English string table; reference keys for every other language. */
export const en = {
  serverAddressTitle: 'Server address',
  serverAddressHint: 'The address of your AREA server, for example https://area.example.com',
  serverAddressLabel: 'Server address',
  serverAddressInvalid: 'Enter an address that starts with http:// or https://',
  serverAddressSaveFailed: 'The address could not be saved. Try again.',
  save: 'Save',
  connectedTo: 'Server',
  change: 'Change',
};

/** Type every string table must match. */
export type Strings = typeof en;
