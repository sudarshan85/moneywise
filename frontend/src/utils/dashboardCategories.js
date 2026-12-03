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

// Split the dashboard's categories into two blocks of cards:
//   main   — the core monthly envelopes above, in that order, followed by
//            envelopes switched on with "Show on dashboard" (temporary ones)
//            and any other envelope that has gone negative so it can't hide.
//            They share one 4-column grid, so temps fill the core's last row.
//   people — Anitha and Vishnu, in their own row spanning the full width
// Everything else stays off the dashboard.
export function dashboardSections(categories) {
    const core = categories.filter(c => CORE.includes(c.name)).sort(byListOrder(CORE));
    const people = categories.filter(c => c.name in ACCENTS).sort(byListOrder(Object.keys(ACCENTS)));
    const extra = categories
        .filter(c => !CORE.includes(c.name) && !(c.name in ACCENTS))
        .filter(c => c.onDashboard || c.available < 0)
        .sort((a, b) => a.name.localeCompare(b.name));
    return { main: [...core, ...extra], people };
}
