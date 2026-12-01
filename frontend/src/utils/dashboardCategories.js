// Dashboard-only presentation rules for specific envelopes, matched by name.
// Renaming one of these categories means updating it here too.

// Per-person envelopes get a pronounced accent so they stand out wherever
// they sort. Value is the CSS modifier class (see Dashboard.css).
const ACCENTS = {
    Anitha: 'accent-anitha',
    Vishnu: 'accent-vishnu',
};

// Rarely used envelopes kept off the dashboard to cut noise. They remain
// normal categories everywhere else, and reappear here if they go negative.
const QUIET = new Set(['Invest', 'Auto Maintenance', 'Insurance', 'Home Maintenance']);

export const accentClass = (name) => ACCENTS[name] || '';

// Accented envelopes render together in their own row under the rest,
// in the order listed in ACCENTS.
export const isAccented = (category) => category.name in ACCENTS;
const accentOrder = Object.keys(ACCENTS);
export const byAccentOrder = (a, b) => accentOrder.indexOf(a.name) - accentOrder.indexOf(b.name);

export const isShownOnDashboard = (category) =>
    !QUIET.has(category.name) || category.available < 0;
