import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as api from '../api/client.js';
import { IconDisplay } from '../components/IconDisplay.jsx';
import { formatCurrency } from '../utils/format.js';
import { dashboardGroups } from '../utils/dashboardCategories.js';
import { useConfigStore } from '../stores/configStore.js';
import './Dashboard.css';

// Spending this far ahead of the month (percentage points) turns an everyday envelope amber.
const PACE_TOLERANCE = 10;

// Fraction of the current month that has passed, counting today (Dec 3 = 3/31).
function monthPace(now = new Date()) {
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    return { day: now.getDate(), daysInMonth, percent: (now.getDate() / daysInMonth) * 100 };
}

function analyzeCategory(cat, pace, paced) {
    const spent = Math.max(0, -cat.activity);
    const base = Math.max(0, cat.available + spent);
    const pct = base > 0 ? (spent / base) * 100 : (spent > 0 ? 100 : 0);
    const isOver = cat.available < 0;
    const isHot = !isOver && paced && cat.monthlyAmount > 0 && !cat.fixedFunding && pct > pace.percent + PACE_TOLERANCE;
    const state = isOver ? 'red' : isHot ? 'amber' : 'healthy';
    return { ...cat, spent, base, pct, isOver, isHot, state };
}

function parseStarredIds(raw) {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
    } catch {
        return [];
    }
}

function StarButton({ starred, name, onToggle }) {
    return (
        <button
            type="button"
            className={`dash-star-btn ${starred ? 'starred' : ''}`}
            onClick={(e) => {
                e.stopPropagation();
                onToggle();
            }}
            title={starred ? `Unstar ${name}` : `Star ${name} to top`}
            aria-label={starred ? `Unstar ${name}` : `Star ${name} to top`}
            aria-pressed={starred}
        >
            {starred ? '★' : '☆'}
        </button>
    );
}

function StatusStrip({ overCount, hotCount, pendingCount, pace }) {
    return (
        <div className="dash-status-strip">
            <div className="dash-status-pills">
                {overCount > 0 && (
                    <span className="dash-pill red">
                        <span className="dash-dot red" />
                        {overCount} over budget
                    </span>
                )}
                {hotCount > 0 && (
                    <span className="dash-pill amber">
                        <span className="dash-dot amber" />
                        {hotCount} ahead of pace
                    </span>
                )}
                {pendingCount > 0 && (
                    <span className="dash-pill muted">
                        {pendingCount} pending
                    </span>
                )}
            </div>
            <div className="dash-pace-meta">
                Day {pace.day} of {pace.daysInMonth} &middot; {Math.round(pace.percent)}% of month
            </div>
        </div>
    );
}

// Left column (desktop) / Bottom (mobile): Cash, Investments & Retirement, and Debt
function AccountsColumn({ assets, liabilities }) {
    const cash = assets.filter(a => a.in_moneypot);
    const invested = assets.filter(a => !a.in_moneypot);

    const renderRow = (acc, tone) => (
        <div key={acc.id} className="dash-acc-row">
            <div className="dash-acc-left">
                <IconDisplay icon={acc.icon} fallback="/icons/briefcase.png" className="dash-ico-sm" />
                <span className="dash-acc-name">{acc.name}</span>
            </div>
            <div className="dash-acc-right">
                <div className={`dash-acc-bal ${tone}`}>
                    {formatCurrency(acc.balance)}
                </div>
                {acc.pendingBalance !== 0 && (
                    <div className={`dash-acc-pend ${acc.pendingBalance > 0 ? 'in' : 'out'}`}>
                        {formatCurrency(acc.pendingBalance, { sign: true })} pending
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <aside className="dash-accounts">
            <div className="dash-acc-panel panel-green">
                <div className="dash-acc-panel-head">Cash</div>
                <div className="dash-acc-panel-body">
                    {cash.length === 0 ? (
                        <div className="dash-no-accounts">No cash accounts</div>
                    ) : (
                        cash.map(a => renderRow(a, 'pos'))
                    )}
                </div>
            </div>

            {invested.length > 0 && (
                <div className="dash-acc-panel panel-blue">
                    <div className="dash-acc-panel-head">Investments &amp; Retirement</div>
                    <div className="dash-acc-panel-body">
                        {invested.map(a => renderRow(a, 'blue'))}
                    </div>
                </div>
            )}

            {liabilities.length > 0 && (
                <div className="dash-acc-panel panel-red">
                    <div className="dash-acc-panel-head">Debt</div>
                    <div className="dash-acc-panel-body">
                        {liabilities.map(a => renderRow(a, 'neg'))}
                    </div>
                </div>
            )}
        </aside>
    );
}

// Starred Spotlight (shown at the very top on both desktop and mobile)
function StarredSection({ items, pace, onToggleStar }) {
    if (items.length === 0) return null;
    return (
        <div className="dash-section-block">
            <div className="dash-sec-label">
                <span>★ Starred</span>
                <span>Pinned to top</span>
            </div>
            <div className="dash-starred-grid">
                {items.map(c => (
                    <div key={c.id} className={`dash-hero-card starred-card state-${c.state}`}>
                        <div className="dash-hero-top">
                            <div className="dash-hero-title">
                                <IconDisplay icon={c.icon} fallback="📦" className="dash-ico-lg" />
                                <span>{c.name}</span>
                            </div>
                            <div className="dash-hero-actions">
                                {c.state === 'red' && <span className="dash-badge red">Over</span>}
                                {c.state === 'amber' && <span className="dash-badge amber">Ahead</span>}
                                {c.state === 'healthy' && c.pendingActivity !== 0 && (
                                    <span className="dash-badge pending">Pending</span>
                                )}
                                <StarButton starred name={c.name} onToggle={() => onToggleStar(c.id)} />
                            </div>
                        </div>

                        <div className="dash-hero-nums">
                            <div className={`dash-hero-big ${c.state}`}>
                                {formatCurrency(c.available)}
                            </div>
                            <div className="dash-hero-sub">
                                left &middot; <strong>{formatCurrency(c.spent)}</strong> spent of {formatCurrency(c.base)}
                            </div>
                        </div>

                        <div>
                            <div className="dash-bar-track">
                                <div className={`dash-bar-fill ${c.state}`} style={{ width: `${Math.min(100, c.pct)}%` }} />
                                {c.monthlyAmount > 0 && !c.fixedFunding && (
                                    <div className="dash-bar-pace" style={{ left: `${pace.percent}%` }} />
                                )}
                            </div>
                            <div className="dash-bar-foot">
                                <span>{Math.round(c.pct)}% used</span>
                                <span>{c.fixedFunding ? `+${formatCurrency(c.monthlyAmount)}/mo pot` : `of ${formatCurrency(c.base)}`}</span>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// Desktop Everyday hero cards
function EverydayHeroCards({ items, pace, onToggleStar }) {
    if (items.length === 0) return null;
    return (
        <div className={`dash-everyday-grid count-${items.length}`}>
            {items.map((c, i) => {
                const isGroc = c.name === 'Groceries' && i === 0;
                return (
                    <div key={c.id} className={`dash-hero-card ${isGroc ? 'groceries' : ''} state-${c.state}`}>
                        <div className="dash-hero-top">
                            <div className="dash-hero-title">
                                <IconDisplay icon={c.icon} fallback="📦" className={isGroc ? 'dash-ico-lg' : 'dash-ico'} />
                                <span>{c.name}</span>
                            </div>
                            <div className="dash-hero-actions">
                                {c.state === 'red' && <span className="dash-badge red">Over</span>}
                                {c.state === 'amber' && <span className="dash-badge amber">Ahead</span>}
                                {c.state === 'healthy' && c.pendingActivity !== 0 && (
                                    <span className="dash-badge pending">Pending</span>
                                )}
                                <StarButton starred={false} name={c.name} onToggle={() => onToggleStar(c.id)} />
                            </div>
                        </div>

                        <div className="dash-hero-nums">
                            <div className={`dash-hero-big ${c.state}`}>
                                {formatCurrency(c.available)}
                            </div>
                            <div className="dash-hero-sub">
                                left &middot; <strong>{formatCurrency(c.spent)}</strong> spent of {formatCurrency(c.base)}
                            </div>
                        </div>

                        <div>
                            <div className="dash-bar-track">
                                <div className={`dash-bar-fill ${c.state}`} style={{ width: `${Math.min(100, c.pct)}%` }} />
                                <div
                                    className="dash-bar-pace"
                                    style={{ left: `${pace.percent}%` }}
                                    title={`Day ${pace.day} of ${pace.daysInMonth}`}
                                />
                            </div>
                            <div className="dash-bar-foot">
                                <span>{Math.round(c.pct)}% used</span>
                                <span>Pace {Math.round(pace.percent)}%</span>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

// Mobile Everyday ledger rows with a single continuous vertical "Today" guideline
function PacedLedgerBlock({ items, pace, onToggleStar }) {
    const blockRef = useRef(null);
    const trackRef = useRef(null);
    const [guideX, setGuideX] = useState(null);

    useLayoutEffect(() => {
        const update = () => {
            if (!blockRef.current || !trackRef.current) return;
            const bRect = blockRef.current.getBoundingClientRect();
            const tRect = trackRef.current.getBoundingClientRect();
            if (tRect.width > 0) {
                setGuideX((tRect.left - bRect.left) + tRect.width * (pace.percent / 100));
            }
        };
        update();
        const ro = new ResizeObserver(update);
        if (blockRef.current) ro.observe(blockRef.current);
        return () => ro.disconnect();
    }, [pace.percent, items.length]);

    if (items.length === 0) return null;

    return (
        <div className="dash-paced-block" ref={blockRef}>
            {guideX != null && (
                <div
                    className="dash-today-guide"
                    style={{ left: `${guideX}px` }}
                    title={`Day ${pace.day} of ${pace.daysInMonth} (${Math.round(pace.percent)}%)`}
                />
            )}
            {items.map((c, i) => (
                <div key={c.id} className={`dash-led-row ${i === 0 ? 'hero' : ''} state-${c.state}`}>
                    <div className="dash-led-name">
                        <IconDisplay icon={c.icon} fallback="📦" className="dash-ico" />
                        <span>{c.name}</span>
                        {c.pendingActivity !== 0 && <span className="dash-pend-dot" title="Has pending charge" />}
                        <StarButton starred={false} name={c.name} onToggle={() => onToggleStar(c.id)} />
                    </div>
                    <div className={`dash-led-left ${c.state}`}>
                        {formatCurrency(c.available)}
                    </div>
                    <div className="dash-led-bar">
                        <div className="dash-led-track" ref={i === 0 ? trackRef : null}>
                            <div
                                className={`dash-led-fill ${c.state}`}
                                style={{ width: `${Math.min(100, c.pct)}%` }}
                            />
                        </div>
                        <span className={`dash-led-pct ${c.state}`}>{Math.round(c.pct)}%</span>
                    </div>
                </div>
            ))}
        </div>
    );
}

// Per-person cards (Anitha & Vishnu), distinct on both desktop and mobile
function PeopleCards({ people, onToggleStar }) {
    if (people.length === 0) return null;
    return (
        <div className="dash-section-block">
            <div className="dash-sec-label"><span>People</span></div>
            <div className="dash-people-strip">
                {people.map(c => {
                    const isAnitha = c.name === 'Anitha';
                    return (
                        <div key={c.id} className={`dash-compact-tile ${isAnitha ? 'anitha' : 'vishnu'} ${c.isOver ? 'state-red' : ''}`}>
                            <div className="dash-compact-left">
                                <IconDisplay icon={c.icon} fallback="📦" className="dash-ico" />
                                <div className="dash-compact-text">
                                    <div className="dash-compact-name">
                                        <span>{c.name}</span>
                                        <StarButton starred={false} name={c.name} onToggle={() => onToggleStar(c.id)} />
                                    </div>
                                    <div className="dash-compact-sub">
                                        {c.fixedFunding
                                            ? `Savings pot · +${formatCurrency(c.monthlyAmount)}/mo`
                                            : `${formatCurrency(c.spent)} spent this mo`}
                                    </div>
                                </div>
                            </div>
                            <div className={`dash-compact-amt ${c.isOver ? 'red' : ''}`}>
                                {formatCurrency(c.available)}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// ==================== MAIN DASHBOARD ====================
export default function Dashboard() {
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const settings = useConfigStore(state => state.settings);
    const updateSettings = useConfigStore(state => state.updateSettings);
    const [optimisticStarred, setOptimisticStarred] = useState(null);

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

    const pace = monthPace();
    const starredIds = optimisticStarred ?? parseStarredIds(settings?.dashboard_starred);
    const starredSet = new Set(starredIds);

    const handleToggleStar = async (categoryId) => {
        const next = starredSet.has(categoryId)
            ? starredIds.filter(id => id !== categoryId)
            : [...starredIds, categoryId];
        setOptimisticStarred(next);
        try {
            await updateSettings({ dashboard_starred: JSON.stringify(next) });
            setOptimisticStarred(null);
        } catch (err) {
            console.error('Failed to save starred categories:', err);
            setOptimisticStarred(null);
        }
    };

    const groups = dashboardGroups(dashboardData.categories);
    const everydayAll = groups.everyday.map(c => analyzeCategory(c, pace, true));
    const billsAll = groups.bills.map(c => analyzeCategory(c, pace, false));
    const pinnedAll = groups.pinned.map(c => analyzeCategory(c, pace, false));
    const peopleAll = groups.people.map(c => analyzeCategory(c, pace, false));

    const allDashboard = [...everydayAll, ...billsAll, ...pinnedAll, ...peopleAll];
    const starred = starredIds
        .map(id => allDashboard.find(c => c.id === id))
        .filter(Boolean);

    const everyday = everydayAll.filter(c => !starredSet.has(c.id));
    const bills = billsAll.filter(c => !starredSet.has(c.id));
    const pinned = pinnedAll.filter(c => !starredSet.has(c.id));
    const people = peopleAll.filter(c => !starredSet.has(c.id));

    const overCount = dashboardData.categories.filter(c => c.available < 0).length;
    const hotCount = everydayAll.filter(c => c.isHot).length;

    return (
        <div className="dashboard">
            <StatusStrip
                overCount={overCount}
                hotCount={hotCount}
                pendingCount={dashboardData.pendingCount}
                pace={pace}
            />

            <div className="dash-layout">
                <AccountsColumn assets={dashboardData.assets} liabilities={dashboardData.liabilities} />

                <div className="dash-main-col">
                    <StarredSection items={starred} pace={pace} onToggleStar={handleToggleStar} />

                    {/* Desktop: Tiered Focus (Hero Everyday + Compact Bills + Pinned cards) */}
                    <div className="dash-desktop-only">
                        {everyday.length > 0 && (
                            <div className="dash-section-block">
                                <div className="dash-sec-label">
                                    <span>Everyday Spending</span>
                                    <span>Paced against Day {pace.day}</span>
                                </div>
                                <EverydayHeroCards items={everyday} pace={pace} onToggleStar={handleToggleStar} />
                            </div>
                        )}

                        {bills.length > 0 && (
                            <div className="dash-section-block">
                                <div className="dash-sec-label">
                                    <span>Monthly Bills &amp; Gas</span>
                                    <span>{bills.filter(b => b.spent > 0).length} of {bills.length} billed</span>
                                </div>
                                <div className="dash-bills-card">
                                    {bills.map(b => {
                                        const paid = b.spent > 0;
                                        const isOver = b.available < 0;
                                        return (
                                            <div key={b.id} className="dash-bill-row">
                                                <div className="dash-bill-left">
                                                    <IconDisplay icon={b.icon} fallback="📦" className="dash-ico-sm" />
                                                    <span className="dash-bill-name">{b.name}</span>
                                                    <span className={`dash-tag ${isOver ? 'red' : paid ? 'paid' : ''}`}>
                                                        {isOver ? 'Over' : paid ? 'Paid' : 'Due'}
                                                    </span>
                                                    <StarButton starred={false} name={b.name} onToggle={() => handleToggleStar(b.id)} />
                                                </div>
                                                <div className="dash-bill-nums">
                                                    <span className={`dash-bill-amt ${isOver ? 'red' : ''}`}>{formatCurrency(b.available)}</span>
                                                    <span className="dash-bill-of">left of {formatCurrency(b.base)}</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {pinned.length > 0 && (
                            <div className="dash-section-block">
                                <div className="dash-sec-label"><span>Pinned Envelopes</span></div>
                                <div className="dash-pinned-row">
                                    {pinned.map(c => (
                                        <div key={c.id} className={`dash-compact-tile ${c.isOver ? 'state-red' : ''}`}>
                                            <div className="dash-compact-left">
                                                <IconDisplay icon={c.icon} fallback="📦" className="dash-ico" />
                                                <div className="dash-compact-text">
                                                    <div className="dash-compact-name">
                                                        <span>{c.name}</span>
                                                        <StarButton starred={false} name={c.name} onToggle={() => handleToggleStar(c.id)} />
                                                    </div>
                                                    <div className="dash-compact-sub">{formatCurrency(c.spent)} spent this mo</div>
                                                </div>
                                            </div>
                                            <div className={`dash-compact-amt ${c.isOver ? 'red' : ''}`}>
                                                {formatCurrency(c.available)}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Mobile: Smooth-scrolling Ledger for Everyday + Bills + Pinned */}
                    <div className="dash-mobile-only">
                        <div className="dash-ledger-card">
                            <div className="dash-led-col-heads">
                                <div>Envelope</div>
                                <div className="r">Left</div>
                                <div>Status</div>
                            </div>

                            {everyday.length > 0 && (
                                <>
                                    <div className="dash-led-group-head">
                                        <span>Everyday Spending</span>
                                        <span>Today = {Math.round(pace.percent)}%</span>
                                    </div>
                                    <PacedLedgerBlock items={everyday} pace={pace} onToggleStar={handleToggleStar} />
                                </>
                            )}

                            {bills.length > 0 && (
                                <>
                                    <div className="dash-led-group-head">
                                        <span>Monthly Bills &amp; Gas</span>
                                        <span>{bills.filter(b => b.spent > 0).length} of {bills.length} billed</span>
                                    </div>
                                    {bills.map(b => {
                                        const paid = b.spent > 0;
                                        const isOver = b.available < 0;
                                        return (
                                            <div key={b.id} className={`dash-led-row ${isOver ? 'state-red' : ''}`}>
                                                <div className="dash-led-name">
                                                    <IconDisplay icon={b.icon} fallback="📦" className="dash-ico-sm" />
                                                    <span>{b.name}</span>
                                                    <StarButton starred={false} name={b.name} onToggle={() => handleToggleStar(b.id)} />
                                                </div>
                                                <div className={`dash-led-left ${isOver ? 'red' : ''}`}>
                                                    {formatCurrency(b.available)}
                                                </div>
                                                <div className="dash-led-bar">
                                                    <span className={`dash-tag ${isOver ? 'red' : paid ? 'paid' : ''}`}>
                                                        {isOver ? 'Over' : paid ? 'Paid' : 'Upcoming'}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </>
                            )}

                            {pinned.length > 0 && (
                                <>
                                    <div className="dash-led-group-head">
                                        <span>Pinned Envelopes</span>
                                    </div>
                                    {pinned.map(c => (
                                        <div key={c.id} className={`dash-led-row ${c.isOver ? 'state-red' : ''}`}>
                                            <div className="dash-led-name">
                                                <IconDisplay icon={c.icon} fallback="📦" className="dash-ico-sm" />
                                                <span>{c.name}</span>
                                                <StarButton starred={false} name={c.name} onToggle={() => handleToggleStar(c.id)} />
                                            </div>
                                            <div className={`dash-led-left ${c.isOver ? 'red' : ''}`}>
                                                {formatCurrency(c.available)}
                                            </div>
                                            <div className="dash-led-bar">
                                                <span className={`dash-tag ${c.isOver ? 'red' : ''}`}>
                                                    {c.isOver ? 'Over budget' : 'Pinned pot'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </>
                            )}
                        </div>
                    </div>

                    {/* People (Anitha & Vishnu): Distinct cards on both desktop and mobile */}
                    <PeopleCards people={people} onToggleStar={handleToggleStar} />
                </div>
            </div>
        </div>
    );
}
