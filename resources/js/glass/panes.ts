/*
 * The elements the canvases draw as glass; theme.css clears the surfaces of the same elements, so keep
 * its `--pane` lists in step. A pane inside another pane or in a window stays a plain surface.
 */
const PANE =
    ':is(' +
    [
        '.fi-section:not(.fi-section-not-contained, .fi-aside)',
        '.fi-section.fi-aside:not(.fi-section-not-contained) > .fi-section-content-ctn',
        '.fi-ta-ctn:not(:has(.fi-ta-content-grid))',
        '.fi-ta-content-grid > .fi-ta-record',
        '.fi-sc-tabs.fi-contained',
        '.fi-sc-wizard.fi-contained',
        '.fi-sc-wizard:not(.fi-contained) > .fi-sc-wizard-header',
        '.fi-tabs:not(.fi-contained)',
        '.fi-wi-stats-overview-stat',
        '.fi-small-stat-block',
        '.fi-empty-state:not(.fi-empty-state-not-contained)',
        '.fi-callout',
        '.fi-simple-main',
    ].join() +
    ')';
/** These hold little text, so their glass is the clearest; the others hold forms, tables or long text. */
const CLEAR = '.fi-ta-record, .fi-wi-stats-overview-stat, .fi-small-stat-block, .fi-simple-main, .fi-sidebar';

export const scrolling = () => document.querySelectorAll<HTMLElement>(`${PANE}:not(${PANE} *, .fi-modal *)`);

/** Below the `lg` width the sidebar is a drawer above the page, which the browser blurs itself. */
export const fixed = () =>
    matchMedia('(width >= 64rem)').matches
        ? document.querySelectorAll<HTMLElement>('.fi-body:not(.fi-body-has-top-navigation) .fi-sidebar')
        : [];

export const isCalm = (pane: HTMLElement) => !pane.matches(CLEAR);
