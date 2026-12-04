// Dashboard layout rules, matched by envelope name. This is a personal app, so
// the layout is hardcoded on purpose. Renaming one of these envelopes means
// updating it here too.

// Variable everyday spending envelopes, paced against the current day of month.
const EVERYDAY = ['Groceries', 'Household', 'Kids', 'Dining Out'];

// Once-a-month bills and small fixed items (no pace warnings).
const BILLS = ['Electric Bill', 'Cell Phone', 'Water', 'Natural Gas', 'Internet', 'Gasoline'];

// Per-person envelopes, always shown as distinct accented cards.
const PEOPLE = ['Anitha', 'Vishnu'];

const byListOrder = (list) => (a, b) => list.indexOf(a.name) - list.indexOf(b.name);

// Split the dashboard's categories by spending role:
//   everyday — variable spending paced against the calendar
//   bills    — once-a-month bills & gas (paid/due status, no pace alerts)
//   pinned   — temporary on_dashboard envelopes + any negative off-dashboard envelope
//   people   — Anitha and Vishnu
// Everything else stays off the dashboard unless it goes negative.
export function dashboardGroups(categories) {
    const everyday = categories.filter(c => EVERYDAY.includes(c.name)).sort(byListOrder(EVERYDAY));
    const bills = categories.filter(c => BILLS.includes(c.name)).sort(byListOrder(BILLS));
    const people = categories.filter(c => PEOPLE.includes(c.name)).sort(byListOrder(PEOPLE));
    const known = new Set([...EVERYDAY, ...BILLS, ...PEOPLE]);
    const pinned = categories
        .filter(c => !known.has(c.name) && (c.onDashboard || c.available < 0))
        .sort((a, b) => (a.available < 0 ? 0 : 1) - (b.available < 0 ? 0 : 1) || a.name.localeCompare(b.name));
    return { everyday, bills, pinned, people };
}
