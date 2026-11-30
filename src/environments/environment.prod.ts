/** Which API this portal talks to. `envLabel` is the pill in the top bar (hidden when null, i.e. production). */
export const environment = {
  production: true,
  env: 'production',
  envLabel: null as string | null,
  undergoing_deployment: false,

  /** The API's origin. Paths start /api/v1/admin (the generated SDK adds them). */
  apiBaseURL: 'https://acdl6ylkpqjrdetgjvr78pna.92.5.86.228.sslip.io',

  /** Not a secret: it ships in the bundle. It only stops the stored values being plain text, and is not shared with any other product. */
  localStoreEncryptionKey: 'u7_nAtbu_VF1zFtTEr9u8ILAk3AWmKZVPzwNRDTD4ozdRIwug5-w4tleArdwTpBu',
};
