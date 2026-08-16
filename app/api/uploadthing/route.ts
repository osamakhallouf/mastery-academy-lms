import { createRouteHandler } from "uploadthing/next";

import { ourFileRouter } from "./core";
import { env } from "@/lib/env";

const callbackUrl = `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/api/uploadthing`;

// Export routes for Next App Router
export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
  config: {
    callbackUrl,
  },
});

export const runtime = "nodejs";
