/* eslint-disable react/no-unescaped-entities */

import React from "react";
import markdownit from "markdown-it";
import markdownItKatex from "markdown-it-katex";
import DOMPurify from 'dompurify';
import 'katex/dist/katex.min.css';

type Props = {
  text: string | undefined | null;
};

const md = markdownit({
  html: true,
  linkify: true,
  typographer: true,
}).use(markdownItKatex, {
  throwOnError: false,
  errorColor: '#cc0000',
});

/**
 * Highlight abnormal medical values with color coding:
 * - Yellow/Orange: slightly elevated, slightly above, mildly elevated, borderline
 * - Red: elevated, high, above normal, critical, abnormal, low (when concerning)
 * - Green: normal, within range, negative, non-reactive
 */
function highlightMedicalValues(text: string): string {
  // Patterns for warning level (yellow/amber) - slight deviations
  const warningPatterns = [
    /\b(slightly (above|elevated|high|increased|low|below|decreased)( range| normal| limit)?)\b/gi,
    /\b(mildly (elevated|high|low|decreased|increased))\b/gi,
    /\b(borderline( high| low)?)\b/gi,
    /\b(marginally (above|below|elevated|high|low))\b/gi,
    /\b(above range)\b/gi,
    /\b(below range)\b/gi,
    /\b(above (the )?(upper |lower )?(limit|range|normal))\b/gi,
    /\b(below (the )?(upper |lower )?(limit|range|normal))\b/gi,
  ];

  // Patterns for danger level (red) - significant abnormalities
  const dangerPatterns = [
    /\b(significantly (elevated|high|low|abnormal|decreased|increased))\b/gi,
    /\b(critically (high|low|elevated))\b/gi,
    /\b(severely (elevated|low|abnormal))\b/gi,
    /\b(very (high|low|elevated))\b/gi,
    /\b(markedly (elevated|high|low|abnormal))\b/gi,
    /\b(dangerously (high|low))\b/gi,
    /\b(abnormally (high|low|elevated))\b/gi,
    /\b(well (above|below) (range|normal|limit))\b/gi,
  ];

  // Patterns for success level (green) - normal values
  const successPatterns = [
    /\b(within (normal|reference)( range| limits| interval)?)\b/gi,
    /\b(normal range)\b/gi,
    /\b(non[- ]?reactive)\b/gi,
    /\b(negative)\b(?!\s+(for|test))/gi, // "negative" but not "negative for" or "negative test"
    /\b(all (other )?(values )?(are )?within (normal|reference)( (range|intervals|limits))?)\b/gi,
    /\b(within (the )?(reference )?(range|interval|limits))\b/gi,
  ];

  let result = text;

  // Apply warning highlighting (yellow/amber)
  warningPatterns.forEach(pattern => {
    result = result.replace(pattern, '<span class="medical-warning">$1</span>');
  });

  // Apply danger highlighting (red)
  dangerPatterns.forEach(pattern => {
    result = result.replace(pattern, '<span class="medical-danger">$1</span>');
  });

  // Apply success highlighting (green)
  successPatterns.forEach(pattern => {
    result = result.replace(pattern, '<span class="medical-success">$1</span>');
  });

  return result;
}

const Markdown = ({ text }: Props) => {
  // Ensure text is a string and not undefined/null
  const safeText = text || '';
  
  // Pre-process to highlight medical values
  const highlightedText = highlightMedicalValues(safeText);
  
  // Process the text with markdown-it (which now handles LaTeX math)
  const htmlcontent = md.render(highlightedText);
  const sanitized = DOMPurify.sanitize(htmlcontent, {
    ADD_TAGS: ['math', 'semantics', 'mrow', 'mi', 'mo', 'mn', 'msup', 'msub', 'mfrac', 'msqrt', 'mroot', 'span'],
    ADD_ATTR: ['xmlns', 'display', 'mode', 'class']
  });
  
  return (
    <div 
      dangerouslySetInnerHTML={{ __html: sanitized }}
      className="markdown-content"
    />
  );
};

export default Markdown;