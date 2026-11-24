import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
import { roomHandlers } from "./roomHandlers";

export const worker = setupWorker(...handlers, ...roomHandlers);