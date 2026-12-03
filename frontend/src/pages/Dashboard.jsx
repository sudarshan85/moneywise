import { useEffect, useState } from 'react';
import * as api from '../api/client.js';
import { IconDisplay } from '../components/IconDisplay.jsx';
import { formatCurrency } from '../utils/format.js';
import { accentClass, dashboardSections } from '../utils/dashboardCategories.js';
import './Dashboard.css';

// Alert component for over-budget categories
function OverBudgetAlert({ count }) {
    if (count <= 0) return null;
    return (
        <div className="over-budget-alert">
            <span className="alert-icon">⚠️</span>
            <span className="alert-text">
                Heads up! You have <strong>{count} {count === 1 ? 'category' : 'categories'}</strong> over budget.
            </span>
        </div>
    );
}

// ==================== CATEGORY CARD ====================
// Spending this far ahead of the month (percentage points) turns the bar amber.
const PACE_TOLERANCE = 10;

// Fraction of the current month that has passed, counting today (Dec 3 = 3/31).
function monthPace(now = new Date()) {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return { day: now.getDate(), daysInMonth, percent: (now.getDate() / daysInMonth) * 100 };
}

function CategoryCard({ category, pace, isExpanded, onToggle, categoryDetails }) {
    const { name, icon, available, activity, pendingActivity, carriedForward, fixedFunding, monthlyAmount } = category;

    // Spent = this month's net outflow; refunds can make activity positive.
    const spent = Math.max(0, -activity);
    // What the envelope had to work with this month: carried forward plus
    // funding, i.e. today's balance plus what has gone out.
    const base = available + spent;
    const percentUsed = base > 0 ? (spent / base) * 100 : (spent > 0 ? 100 : 0);

    // Only monthly-budget envelopes are judged against the calendar; savings
    // pots (fixed funding) and temporary envelopes are not.
    const paced = monthlyAmount > 0 && !fixedFunding;
    const isOverBudget = available < 0;
    const isAheadOfPace = !isOverBudget && paced && percentUsed > pace.percent + PACE_TOLERANCE;
    const hasPending = pendingActivity !== 0;

    let cardState = 'healthy';
    if (isOverBudget) cardState = 'over-budget';
    else if (isAheadOfPace) cardState = 'low-budget';

    return (
        <div className={`category-card ${cardState} ${accentClass(name)} ${isExpanded ? 'expanded' : ''}`}>
            <div
                className="card-main"
                onClick={onToggle}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onToggle();
                    }
                }}
                role="button"
                tabIndex={0}
                aria-expanded={isExpanded}
                aria-label={`${name}, ${formatCurrency(spent)} spent, ${formatCurrency(available)} left`}
            >
                <div className="card-header">
                    <div className="card-icon">
                        <IconDisplay icon={icon} fallback="📦" className="category-icon-large" />
                    </div>
                    <div className="card-name">{name}</div>
                    {hasPending && <span className="pending-badge" title="Has pending transactions">🅿️</span>}
                </div>

                <div className="card-figures">
                    <div className="card-figure">
                        <span className="figure-label">Spent</span>
                        <span className="figure-value spent">{formatCurrency(spent)}</span>
                    </div>
                    <div className="card-figure">
                        <span className="figure-label">Left</span>
                        <span className={`figure-value left ${cardState} ${available === 0 ? 'zero' : ''}`}>
                            {formatCurrency(available)}
                        </span>
                    </div>
                </div>

                <div
                    className="card-progress"
                    title={`${formatCurrency(spent)} spent of ${formatCurrency(Math.max(0, base))} this month`}
                >
                    <div className="progress-bar-mini">
                        <div
                            className={`progress-fill-mini ${cardState}`}
                            style={{ width: `${Math.min(100, percentUsed)}%` }}
                        />
                        {paced && (
                            <div
                                className="pace-tick"
                                style={{ left: `${pace.percent}%` }}
                                title={`Day ${pace.day} of ${pace.daysInMonth}: spending evenly would put you here`}
                            />
                        )}
                    </div>
                    <span className="progress-of">of {formatCurrency(Math.max(0, base))}</span>
                    <span
                        className={`progress-percent ${cardState}`}
                        title={isAheadOfPace ? `Ahead of pace: ${Math.round(pace.percent)}% of the month has passed` : undefined}
                    >
                        {Math.round(percentUsed)}%
                    </span>
                </div>

                <div className="card-expand-hint">
                    {isExpanded ? '▲' : '▼'}
                </div>
            </div>

            {isExpanded && (
                <div className="card-details">
                    <div className="card-stats-list">
                        <div className="stat-row">
                            <span className="stat-label">Pending</span>
                            <span className={`stat-value ${pendingActivity !== 0 ? 'pending' : 'muted'}`}>
                                {pendingActivity !== 0 ? formatCurrency(pendingActivity) : '—'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Total Txns</span>
                            <span className={`stat-value ${!categoryDetails?.transactionCount ? 'muted' : ''}`}>
                                {categoryDetails?.transactionCount || '—'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Avg per Txn</span>
                            <span className={`stat-value ${!categoryDetails?.avgPerTransaction ? 'muted' : ''}`}>
                                {categoryDetails && categoryDetails.avgPerTransaction > 0
                                    ? formatCurrency(categoryDetails.avgPerTransaction)
                                    : '—'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Spent Last Month</span>
                            <span className={`stat-value ${!categoryDetails?.spentLastMonth ? 'muted' : ''}`}>
                                {categoryDetails && categoryDetails.spentLastMonth > 0
                                    ? formatCurrency(categoryDetails.spentLastMonth)
                                    : '—'}
                            </span>
                        </div>
                        <div className="stat-row">
                            <span className="stat-label">Carried Forward</span>
                            <span className={`stat-value ${carriedForward === 0 ? 'muted' : ''}`}>
                                {carriedForward !== 0 ? formatCurrency(carriedForward) : '—'}
                            </span>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ==================== MAIN DASHBOARD ====================
export default function Dashboard() {
    const [dashboardData, setDashboardData] = useState(null);
    const [expandedCardId, setExpandedCardId] = useState(null);
    const [cardTransactions, setCardTransactions] = useState({});
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Fetch dashboard data on mount
    useEffect(() => {
        async function fetchData() {
            try {
                setLoading(true);
                const data = await api.getDashboardData();
                setDashboardData(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, []);

    // Fetch transactions when a card is expanded
    const handleCardToggle = async (categoryId) => {
        if (expandedCardId === categoryId) {
            setExpandedCardId(null);
            return;
        }

        setExpandedCardId(categoryId);

        // Fetch transactions for this category if not already loaded
        if (!cardTransactions[categoryId]) {
            try {
                const details = await api.getCategoryDetails(categoryId);
                setCardTransactions(prev => ({
                    ...prev,
                    [categoryId]: details
                }));
            } catch (err) {
                console.error('Failed to fetch category transactions:', err);
            }
        }
    };

    if (loading) {
        return (
            <div className="dashboard-loading">
                <div className="loading-spinner"></div>
                <p>Loading dashboard...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-error">
                <span>⚠️</span>
                <p>Error loading dashboard: {error}</p>
            </div>
        );
    }

    if (!dashboardData) return null;

    const { pendingCount, categories, assets, liabilities } = dashboardData;

    // Account order comes from the server (user-managed sort_order)
    const sortedAssets = assets;

    const sections = dashboardSections(categories);
    const pace = monthPace();
    const renderCard = (cat) => (
        <CategoryCard
            key={cat.id}
            category={cat}
            pace={pace}
            isExpanded={expandedCardId === cat.id}
            onToggle={() => handleCardToggle(cat.id)}
            categoryDetails={cardTransactions[cat.id]}
        />
    );

    // Count over-budget categories
    const overBudgetCount = categories.filter(c => c.available < 0).length;

    return (
        <div className="dashboard">
            {pendingCount > 0 && (
                <div className="pending-note">
                    🅿️ {pendingCount} pending {pendingCount === 1 ? 'transaction' : 'transactions'}
                </div>
            )}

            {/* Over Budget Alert */}
            <OverBudgetAlert count={overBudgetCount} />

            {/* Main Dashboard Grid - 2 columns: accounts + categories */}
            <div className="dashboard-grid-v2">
                {/* Left Panel - Assets & Debt */}
                <div className="accounts-column">
                    {/* Assets */}
                    <div className="account-panel assets-panel">
                        <div className="account-panel-header">Assets</div>
                        <div className="account-list">
                            {sortedAssets.length === 0 ? (
                                <div className="no-accounts">No asset accounts</div>
                            ) : (
                                sortedAssets.map(acc => {
                                    const hasPending = acc.pendingBalance !== 0;
                                    return (
                                        <div key={acc.id} className="account-row">
                                            <div className="account-name">
                                                <IconDisplay icon={acc.icon} fallback="/icons/briefcase.png" className="account-icon" />
                                                <span>{acc.name}</span>
                                            </div>
                                            <div className="account-balances-inline">
                                                <span className="account-balance-main">
                                                    {formatCurrency(acc.balance)}
                                                </span>
                                                {hasPending && (
                                                    <span className={`pending-inline ${acc.pendingBalance >= 0 ? 'inflow' : 'outflow'}`}>
                                                        ({formatCurrency(acc.pendingBalance, { sign: true })})
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    {/* Debt */}
                    <div className="account-panel debt-panel">
                        <div className="account-panel-header">Debt</div>
                        <div className="account-list">
                            {liabilities.length === 0 ? (
                                <div className="no-accounts">No debt accounts</div>
                            ) : (
                                liabilities.map(acc => {
                                    const hasPending = acc.pendingBalance !== 0;
                                    return (
                                        <div key={acc.id} className="account-row">
                                            <div className="account-name">
                                                <IconDisplay icon={acc.icon} fallback="/icons/briefcase.png" className="account-icon" />
                                                <span>{acc.name}</span>
                                            </div>
                                            <div className="account-balances-inline">
                                                <span className="account-balance-main">
                                                    {formatCurrency(acc.balance)}
                                                </span>
                                                {hasPending && (
                                                    <span className={`pending-inline ${acc.pendingBalance >= 0 ? 'inflow' : 'outflow'}`}>
                                                        ({formatCurrency(acc.pendingBalance, { sign: true })})
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Panel - Category Card Grid */}
                <div className="categories-column">
                    {/* Core + temporary envelopes in one grid; Anitha and Vishnu share the last row */}
                    {sections.main.length > 0 && (
                        <div className="category-card-grid">
                            {sections.main.map(renderCard)}
                        </div>
                    )}
                    {sections.people.length > 0 && (
                        <div className="category-card-grid people-row">
                            {sections.people.map(renderCard)}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
