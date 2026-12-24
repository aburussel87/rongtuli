/** The parts of GET /me/profile that Settings shows. */
export interface MyProfile {
  id: string;
  email: string;
  username: string;
  adultConfirmedAt: string | null;
  createdAt: string;
}
