"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { CheckoutInput } from "@/schemas/checkout";
import type { Address } from "@/types/address";
import { isOtherHouse, withTypedStreet } from "@/lib/place-name-rule";

type Home = { name: string; phone: string | null; address: Address };
/** What came from the home. Whatever no longer matches was edited by the buyer, and is theirs. */
type Filled = { street2: string; city: string; zip: string; phone: string | null };

export type FuneralHomeDelivery = {
  /** The delivery goes to the home, so the name asked for is the person being honored. */
  inMemory: boolean;
  showPlace: boolean;
  /** The home's name while «Deliver to …» is worth offering, else null. */
  offer: string | null;
  deliverToHome: () => void;
  streetChanged: (before: string, after: string) => void;
  placeTyped: (value: string) => void;
};

const NAME = "delivery.recipient.name";
const PHONE = "delivery.recipient.phone";
const TYPED_FIELDS = [
  NAME,
  PHONE,
  "delivery.address.placeName",
  "delivery.address.street1",
  "delivery.address.street2",
  "delivery.address.city",
  "delivery.address.zip",
] as const;

/**
 * The delivery of a shopper who came through a funeral home's link in the last
 * 30 days. That says who sent them, not that this order is for a funeral: only a
 * sympathy cart starts out delivering there, any other cart gets a button. What
 * the buyer types always wins.
 */
export function useFuneralHomeDelivery(form: UseFormReturn<CheckoutInput>, sympathyCart: boolean): FuneralHomeDelivery {
  const [home, setHome] = useState<Home | null>(null);
  const [filled, setFilled] = useState<Filled | null>(null);
  const [everFilled, setEverFilled] = useState(false);
  const typedPlaceRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/referral", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { home?: Home | null } | null) => {
        if (!cancelled && d?.home) setHome(d.home);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  function fill(to: Home) {
    const { street1, street2 = "", city, state, zip } = to.address;
    typedPlaceRef.current = undefined;
    form.setValue("delivery.address.placeName", to.name);
    form.setValue("delivery.address.street1", street1);
    form.setValue("delivery.address.street2", street2);
    form.setValue("delivery.address.city", city);
    form.setValue("delivery.address.state", state);
    form.setValue("delivery.address.zip", zip);
    const usePhone = !!to.phone && !form.getValues(PHONE)?.trim();
    if (usePhone) form.setValue(PHONE, to.phone!);
    // «Continue» may already have complained about the empty fields.
    form.clearErrors(["delivery.address", PHONE]);
    setFilled({ street2, city, zip, phone: usePhone ? to.phone : null });
    setEverFilled(true);
  }

  const triedRef = useRef(false);
  useEffect(() => {
    if (!home || !sympathyCart || triedRef.current) return;
    triedRef.current = true;
    // Read now, not when the request left: they may have typed or chosen pickup since.
    if (form.getValues("delivery.method") !== "delivery") return;
    if (TYPED_FIELDS.some((f) => form.getValues(f)?.trim())) return;
    fill(home);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home, sympathyCart]);

  const method = form.watch("delivery.method");
  const zip = form.watch("delivery.address.zip") ?? "";
  // A ZIP still being typed is not another address yet.
  const otherZip = !!filled && /^\d{5}/.test(zip) && zip.slice(0, 5) !== filled.zip.slice(0, 5);
  const atHome = !!filled && !otherZip;
  const inMemory = method === "delivery" && atHome;

  // One input, two meanings: whoever receives or collects, or the person being
  // honored. Each keeps its own text, so neither is ever sent as the other.
  // Before paint, and so before the checkout's own effects read the form.
  const namesRef = useRef({ honored: "", recipient: "" });
  const wasInMemoryRef = useRef(false);
  useLayoutEffect(() => {
    if (wasInMemoryRef.current === inMemory) return;
    wasInMemoryRef.current = inMemory;
    namesRef.current[inMemory ? "recipient" : "honored"] = form.getValues(NAME) ?? "";
    form.setValue(NAME, namesRef.current[inMemory ? "honored" : "recipient"]);
    form.clearErrors(NAME);
  }, [inMemory, form]);

  // The funeral home's phone must not receive the pickup texts. It comes back
  // with delivery, if nothing was typed over what was filled in.
  const phoneTakenOutRef = useRef(false);
  useLayoutEffect(() => {
    if (!filled?.phone) return;
    const phone = form.getValues(PHONE);
    if (method === "pickup") {
      if (phone !== filled.phone) return;
      form.setValue(PHONE, "");
      phoneTakenOutRef.current = true;
    } else if (phoneTakenOutRef.current) {
      phoneTakenOutRef.current = false;
      if (phone) return;
      form.setValue(PHONE, filled.phone);
      form.clearErrors(PHONE);
    }
  }, [method, filled, form]);

  function streetChanged(before: string, after: string) {
    const placeName = form.getValues("delivery.address.placeName");
    if (placeName && !withTypedStreet({ street1: before, placeName }, after, typedPlaceRef.current).placeName) {
      form.setValue("delivery.address.placeName", "");
    }
    if (!filled || !isOtherHouse(before, after)) return;
    const clearIfUntouched = (field: (typeof TYPED_FIELDS)[number], value: string | null) => {
      if (value && form.getValues(field) === value) form.setValue(field, "");
    };
    clearIfUntouched("delivery.address.street2", filled.street2);
    clearIfUntouched("delivery.address.city", filled.city);
    clearIfUntouched("delivery.address.zip", filled.zip);
    clearIfUntouched(PHONE, filled.phone);
    setFilled(null);
  }

  return {
    inMemory,
    showPlace: !!home && (sympathyCart || everFilled),
    offer: home && !atHome ? home.name : null,
    deliverToHome: () => {
      if (!home) return;
      fill(home);
      // The button goes away, and the name is what is left to fill in.
      form.setFocus(NAME);
    },
    streetChanged,
    placeTyped: (value) => {
      typedPlaceRef.current = value || undefined;
    },
  };
}
