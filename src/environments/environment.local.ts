/** Which API this portal talks to. `envLabel` is the pill in the top bar (hidden when null, i.e. production). */
export const environment = {
  production: false,
  env: 'local',
  envLabel: 'Local' as string | null,
  undergoing_deployment: false,

  /** The API's origin. Paths start /api/v1/admin (the generated SDK adds them). */
  apiBaseURL: 'http://localhost:3000',

  /** Not a secret: it ships in the bundle. It only stops the stored values being plain text, and is not shared with any other product. */
  localStoreEncryptionKey: 'FJq6IWNzG_kLeuKShqkLmEH_iSQuWnmXJJW6hhHK_mRRmD4wSkIeoFh9KbhQ1d_o',
};
