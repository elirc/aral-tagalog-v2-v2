export { CourseContentLoader } from "@aral/core";

/** Reads one split-content file from the static course assets copied by scripts/prepare-content.mjs. */
export async function fetchContentJson(file: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`/_course/web/${file}`, { signal: controller.signal });
    if (!response.ok) throw new Error("Could not load this content. Please retry.");
    return await response.json();
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Content took too long to load. Please retry.");
    throw error;
  } finally { clearTimeout(timer); }
}
