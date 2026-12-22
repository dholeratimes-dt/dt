import { unstable_cache } from "next/cache";
import { getProjectInfo } from "./api";

// The landing page and article sidebars need cards, not full article bodies.
export const getProjectCards = unstable_cache(
  () => getProjectInfo({ includeBody: false }),
  ["dholera-sir-project-info-v2"],
  { revalidate: 3600, tags: ["dholera-sir-project-info"] },
);
