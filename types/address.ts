export type Address = {
  /** Delivery only: the funeral home, hospital or office at this street. */
  placeName?: string;
  street1: string;
  street2?: string;
  city: string;
  state: string;
  zip: string;
  country: "US";
};
