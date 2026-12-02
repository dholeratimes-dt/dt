import { PortableText } from "@portabletext/react";
import BlogReadMore from "../../dholera-updates/blogs/[slug]/BlogReadMore";
import ArticleCallButton from "./ArticleCallButton";
import ArticleContactPanel from "./ArticleContactPanel";
import ArticleWhatsAppButton from "./ArticleWhatsAppButton";
import { getHeadingText } from "./tableOfContents.js";

const CONCLUSION_HEADING = /\bconclusions?\b|निष्कर्ष/iu;
const FAQ_HEADING = /\bfaqs?\b|\bfrequently\s+asked\s+questions?\b|अक्सर\s+पूछे|सामान्य\s+प्रश्न|प्रश्नोत्तर/iu;
const CALL_BUTTON_BLOCK = { _type: "articleCallButton", _key: "article-call-button" };
const CONTACT_PANEL_BLOCK = { _type: "articleContactPanel", _key: "article-contact-panel" };

export default function ArticleContent({ value = [], components }) {
  const headingIndexes = value.flatMap(
    (block, index) =>
      block?._type === "block" && /^h[1-6]$/.test(block.style) ? [index] : [],
  );
  const firstHeadingIndex = headingIndexes[0] ?? -1;
  const firstParagraphIndex = value.findIndex(
    (block) =>
      block?._type === "block" &&
      !block.listItem &&
      (!block.style || block.style === "normal"),
  );
  // Keep every opening paragraph before the button. Without headings, place
  // the button after the first paragraph instead of at the article's end.
  const introEnd = firstHeadingIndex >= 0
    ? firstHeadingIndex
    : firstParagraphIndex >= 0 ? firstParagraphIndex + 1 : value.length;
  const introduction = value.slice(0, introEnd);
  const callButtonIndex = headingIndexes[3] ?? value.length;
  const contactPanelIndex = headingIndexes.find(
    (index) => CONCLUSION_HEADING.test(getHeadingText(value[index])),
  ) ?? headingIndexes.find(
    (index) => FAQ_HEADING.test(getHeadingText(value[index])),
  ) ?? -1;
  // The combined panel supplies the call action if both placements coincide.
  const showCallButton = headingIndexes.length >= 3 && callButtonIndex !== contactPanelIndex;
  const remainingContent = value.slice(introEnd).flatMap((block, offset) => {
    const index = introEnd + offset;
    if (index === contactPanelIndex) return [CONTACT_PANEL_BLOCK, block];
    if (showCallButton && index === callButtonIndex) return [CALL_BUTTON_BLOCK, block];
    return [block];
  });
  if (showCallButton && callButtonIndex === value.length) {
    remainingContent.push(CALL_BUTTON_BLOCK);
  }
  const articleComponents = {
    ...components,
    types: {
      ...components?.types,
      articleCallButton: ArticleCallButton,
      articleContactPanel: ArticleContactPanel,
    },
  };

  return (
    <>
      <div className="flow-root max-w-none text-xl [&>:first-child]:mt-0">
        <PortableText value={introduction} components={components} />
        <ArticleWhatsAppButton />
      </div>
      {remainingContent.length > 0 && (
        <BlogReadMore>
          <PortableText value={remainingContent} components={articleComponents} />
        </BlogReadMore>
      )}
    </>
  );
}
