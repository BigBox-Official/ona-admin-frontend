/**
 * What the retention purge leaves of a wedding's guests (the API types it as an open object, so the shape lives here).
 * Counts per event and the top songs; nothing personal.
 */
export interface GuestSummary {
  guestsDeletedOn: string | null;
  events: {
    invitationId: string;
    label: string;
    partiesInvited: number;
    partiesAttending: number;
    partiesDeclined: number;
    peopleComing: number;
    adults: number;
    children: number;
  }[];
  topSongs: { title: string; artist: string | null; requests: number }[];
}
