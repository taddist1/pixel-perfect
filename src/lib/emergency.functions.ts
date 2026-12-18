import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { guestCallSchema, trackTokenSchema } from "@/lib/emergency";
import { closeGuestCall, createGuestCall, readGuestCall } from "@/lib/emergency.server";

const tokenInput = (input: unknown) => z.object({ token: trackTokenSchema }).parse(input);

/** Public: a visitor without an account sends an urgent request and gets a private tracking token back once. */
export const createGuestServiceCall = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => guestCallSchema.parse(input))
  .handler(async ({ data }) => createGuestCall({ city: data.city, phone: data.phone, description: data.description, name: data.name }));

/** Public, token-gated: the technician's number is included only after acceptance. */
export const getGuestServiceCall = createServerFn({ method: "POST" })
  .inputValidator(tokenInput)
  .handler(async ({ data }) => ({ call: await readGuestCall(data.token) }));

export const closeGuestServiceCall = createServerFn({ method: "POST" })
  .inputValidator(tokenInput)
  .handler(async ({ data }) => ({ closed: await closeGuestCall(data.token) }));
