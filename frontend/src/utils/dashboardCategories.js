// Dashboard layout rules, matched by envelope name. This is a personal app, so
// the layout is hardcoded on purpose. Renaming one of these envelopes means
// updating it here too.

// Core monthly envelopes, in display order.
const CORE = [
    'Groceries', 'Household', 'Kids', 'Dining Out', 'Gasoline',
    'Electric Bill', 'Water', 'Internet', 'Cell Phone', 'Natural Gas',
];

// Per-person envelopes, always last, each with its own accent (Dashboard.css).
const ACCENTS = {
    Anitha: 'accent-anitha',
    Vishnu: 'accent-vishnu',
};

export const accentClass = (name) => ACCENTS[name] || '';

const byListOrder = (list) => (a, b) => list.indexOf(a.name) - list.indexOf(b.name);

// Split the dashboard's categories into the three rows of cards:
//   core   — the monthly envelopes above, in that order
//   extra  — envelopes switched on with "Show on dashboard" (temporary ones),
//            plus any other envelope that has gone negative so it can't hide
//   people — Anitha and Vishnu
// Everything else stays off the dashboard.
export function dashboardSections(categories) {
    const core = categories.filter(c => CORE.includes(c.name)).sort(byListOrder(CORE));
    const people = categories.filter(c => c.name in ACCENTS).sort(byListOrder(Object.keys(ACCENTS)));
    const extra = categories
        .filter(c => !CORE.includes(c.name) && !(c.name in ACCENTS))
        .filter(c => c.onDashboard || c.available < 0)
        .sort((a, b) => a.name.localeCompare(b.name));
    return { core, extra, people };
}
