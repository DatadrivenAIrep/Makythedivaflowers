/** Shared by the event screens. Every touch target is at least 44 px. The look is the panel's own: same cards, fields and buttons. */
const PRESS = "transition-[background-color,transform] active:scale-[0.97] disabled:opacity-40 disabled:active:scale-100";
const FOCUS = "focus:outline-2 focus:outline-offset-0 focus:outline-rouge";

/** A filled field, for forms. */
export const FIELD = `min-h-11 min-w-0 rounded-xl border border-ink/15 bg-admin-soft px-3 text-base placeholder:text-mute-500 focus:bg-white ${FOCUS}`;
/** Reads as plain text until it is touched, for what is mostly read. */
export const QUIET_FIELD = `min-h-11 min-w-0 rounded-xl bg-transparent text-ellipsis px-3 text-base placeholder:text-mute-500 hover:bg-ink/5 focus:bg-white ${FOCUS}`;
export const BUTTON = `min-h-11 min-w-11 rounded-full bg-admin-neutral px-4 text-[15px] font-medium hover:bg-mute-200 ${PRESS}`;
/** BUTTON, for use straight on the page's background. */
export const PAGE_BUTTON = `min-h-11 min-w-11 rounded-full border border-ink/15 bg-white px-5 text-[15px] font-medium hover:bg-mute-100/60 ${PRESS}`;
export const PRIMARY = `min-h-11 rounded-full bg-rouge px-5 text-[15px] font-bold text-white hover:bg-admin-rouge-hover ${PRESS}`;
export const ICON_BUTTON = `grid size-11 shrink-0 place-items-center rounded-full text-mute-500 hover:bg-ink/5 hover:text-ink ${PRESS}`;
/** An action written in the text: "+ Flor". */
export const TEXT_BUTTON = `inline-flex min-h-11 min-w-11 items-center rounded-lg text-[15px] font-medium text-rouge hover:underline ${PRESS}`;
export const CARD = "rounded-admin-card border border-admin-line bg-white shadow-admin-card p-5";
export const HEADING = "font-display text-2xl font-medium tracking-[-0.01em]";
export const ALERT = "rounded-admin-card bg-admin-urgent p-4 text-[15px] text-admin-urgent-ink";
/** The search box, on the page's background. */
export const SEARCH = "min-h-12 w-full rounded-full border border-ink/15 bg-white px-5 text-base placeholder:text-mute-500 focus:outline-2 focus:outline-rouge";
