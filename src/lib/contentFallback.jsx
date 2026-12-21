import ContentUnavailable from "../app/(main)/components/ContentUnavailable";
import { isContentUnavailable } from "./sanityAvailability.mjs";

export const unavailableMetadata = {
  title: "Content temporarily unavailable | Dholera Times",
  robots: { index: false, follow: true },
};

export function withContentFallback(render, { partial = false } = {}) {
  return async function ContentWithFallback(props) {
    try { return await render(props); }
    catch (error) {
      if (!isContentUnavailable(error)) throw error;
      return <ContentUnavailable page={!partial} />;
    }
  };
}

export function withMetadataFallback(generate) {
  return async function MetadataWithFallback(props) {
    try { return await generate(props); }
    catch (error) {
      if (!isContentUnavailable(error)) throw error;
      return unavailableMetadata;
    }
  };
}
