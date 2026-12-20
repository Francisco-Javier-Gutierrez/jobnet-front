import { defineEventHandler } from "h3";
import {
  getAuthenticatedAccountContext,
  resolveDeleteRequirements,
} from "../../utils/accountDeleteAuth";

export default defineEventHandler(async (event) => {
  const ctx = await getAuthenticatedAccountContext(event);
  return await resolveDeleteRequirements(ctx);
});
