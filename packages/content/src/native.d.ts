import type { WebCourseBootstrap } from "@aral/core";

/** Shipped mobile content: the bootstrap plus one lazy reader per split file. */
declare const native: { bootstrap: WebCourseBootstrap; files: Record<string, () => unknown> };
export = native;
