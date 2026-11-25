/** Which API this portal talks to. `envLabel` is the pill in the top bar (hidden when null, i.e. production). */
export const environment = {
  production: false,
  env: 'staging',
  envLabel: 'Staging' as string | null,
  undergoing_deployment: false,

  /** The API's origin. Paths start /api/v1/admin (the generated SDK adds them). */
  apiBaseURL: 'https://test.ona.app',

  /** Not a secret: it ships in the bundle. It only stops the stored values being plain text, and is not shared with any other product. */
  localStoreEncryptionKey: 'aIQBfNFfFrCKmUhsbCgFYA0-T3doJA8nOCmzMFPMqv3ulH0fizkzCUuvvEd0XY1z',
};
