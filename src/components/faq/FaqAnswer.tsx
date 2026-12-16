"use client";

import { Fragment } from "react";
import { parseFaqAnswer, type FaqInlineToken } from "./faq-answer-parser";

export interface FaqAnswerProps {
  content: string;
  className?: string;
}

function renderInlineTokens(
  tokens: ReadonlyArray<FaqInlineToken>,
  keyPrefix: string,
) {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (token.type === "bold") {
      return (
        <strong key={key} className="text-plain-cream font-semibold">
          {token.value}
        </strong>
      );
    }
    if (token.type === "link") {
      return (
        <a
          key={key}
          href={token.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-plain-pink decoration-plain-pink/60 hover:text-plain-pink-light focus-visible:outline-plain-pink break-all underline underline-offset-4 transition focus-visible:rounded-xs focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          {token.label}
        </a>
      );
    }
    return <Fragment key={key}>{token.value}</Fragment>;
  });
}

/**
 * Safe FAQ answer renderer (IT-06-FE-02).
 * Supports line breaks, **bold**, bullet lists, and http(s) links opening in a
 * new tab with `rel="noopener noreferrer"`. Never uses dangerouslySetInnerHTML.
 * Also reusable inside the Admin preview (IT-06-FE-04).
 */
export function FaqAnswer({ content, className = "" }: FaqAnswerProps) {
  const blocks = parseFaqAnswer(content);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div
      className={`text-body text-plain-cream/90 space-y-2.5 break-words ${className}`}
    >
      {blocks.map((block, blockIdx) => {
        if (block.type === "list") {
          return (
            <ul
              key={`b-${blockIdx}`}
              className="marker:text-plain-pink list-disc space-y-1.5 pl-5"
            >
              {block.items.map((tokens, itemIdx) => (
                <li key={`li-${blockIdx}-${itemIdx}`} className="break-words">
                  {renderInlineTokens(tokens, `li-${blockIdx}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`b-${blockIdx}`} className="break-words">
            {block.lines.map((tokens, lineIdx) => (
              <Fragment key={`ln-${blockIdx}-${lineIdx}`}>
                {lineIdx > 0 && <br />}
                {renderInlineTokens(tokens, `ln-${blockIdx}-${lineIdx}`)}
              </Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
