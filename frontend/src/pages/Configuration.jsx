import { useEffect, useState, useRef } from 'react';
import { useConfigStore } from '../stores/configStore.js';
import { Modal, ConfirmModal } from '../components/Modal.jsx';
import { showToast } from '../components/Toast.jsx';
import { IconDisplay } from '../components/IconDisplay.jsx';
import { displayCategoryName } from '../utils/format.js';
import IconPicker from '../components/IconPicker.jsx';
import * as api from '../api/client.js';
import './Configuration.css';

// Account types
const ACCOUNT_TYPES = {
    bank: { label: 'Bank Account' },
    credit_card: { label: 'Credit Card' },
    cash: { label: 'Cash' },
    investment: { label: 'Investment' },
    retirement: { label: 'Retirement' },
    loan: { label: 'Loan' },
};

// Default icons
const DEFAULT_ICONS = {
    account: '/icons/briefcase.png',
    category: '/icons/cat.png',
    hide: '/icons/hide.png',
    edit: '/icons/edit.png',
};

export default function Configuration() {
    const {
        accounts, categories, settings, showHidden,
        fetchAll, toggleShowHidden,
        createAccount, updateAccount, deleteAccount,
        createCategory, updateCategory, deleteCategory,
        error, clearError,
    } = useConfigStore();

    const [activeTab, setActiveTab] = useState('accounts');

    // Modal states
    const [accountModal, setAccountModal] = useState({ open: false, account: null, icon: null });
    const [categoryModal, setCategoryModal] = useState({ open: false, category: null, icon: null });
    const [deleteModal, setDeleteModal] = useState({ open: false, type: null, item: null });
    const [historyModal, setHistoryModal] = useState({ open: false, category: null, history: [] });
    const [monthlyIncome, setMonthlyIncome] = useState('');
    const [isEditingIncome, setIsEditingIncome] = useState(false);

    useEffect(() => {
        fetchAll();
    }, [showHidden]);

    // Auto-clear error after 5s
    useEffect(() => {
        if (error) {
            const timer = setTimeout(clearError, 5000);
            return () => clearTimeout(timer);
        }
    }, [error]);

    // Load monthly income from settings
    useEffect(() => {
        if (settings?.monthly_income) {
            setMonthlyIncome(settings.monthly_income);
        }
    }, [settings]);

    // Reset icon when modal opens
    useEffect(() => {
        if (accountModal.open) {
            setAccountModal(prev => ({ ...prev, icon: prev.account?.icon || null }));
        }
    }, [accountModal.open]);

    useEffect(() => {
        if (categoryModal.open) {
            setCategoryModal(prev => ({ ...prev, icon: prev.category?.icon || null }));
        }
    }, [categoryModal.open]);

    // ==================== ACCOUNT HANDLERS ====================

    const handleSaveAccount = async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = {
            name: formData.get('name'),
            type: formData.get('type'),
            icon: accountModal.icon,
            in_moneypot: formData.get('in_moneypot') === 'on',
        };

        try {
            if (accountModal.account) {
                await updateAccount(accountModal.account.id, data);
            } else {
                await createAccount(data);
            }
            setAccountModal({ open: false, account: null, icon: null });
        } catch {
            // Error handled by store
        }
    };

    const handleToggleAccountHidden = async (account) => {
        await updateAccount(account.id, { is_hidden: !account.is_hidden });
    };

    const handleDeleteAccount = async () => {
        try {
            await deleteAccount(deleteModal.item.id);
            setDeleteModal({ open: false, type: null, item: null });
        } catch {
            setDeleteModal({ open: false, type: null, item: null });
        }
    };

    // ==================== CATEGORY HANDLERS ====================

    const handleSaveCategory = async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = {
            name: formData.get('name'),
            icon: categoryModal.icon,
            monthly_amount: parseFloat(formData.get('monthly_amount')) || 0,
            fixed_funding: formData.get('fixed_funding') === 'on',
            on_dashboard: formData.get('on_dashboard') === 'on',
        };

        try {
            if (categoryModal.category) {
                await updateCategory(categoryModal.category.id, data);
            } else {
                await createCategory(data);
            }
            setCategoryModal({ open: false, category: null, icon: null });
        } catch {
            // Error handled by store
        }
    };

    const handleToggleCategoryHidden = async (category) => {
        await updateCategory(category.id, { is_hidden: !category.is_hidden });
    };

    const handleDeleteCategory = async () => {
        try {
            await deleteCategory(deleteModal.item.id);
            setDeleteModal({ open: false, type: null, item: null });
        } catch {
            setDeleteModal({ open: false, type: null, item: null });
        }
    };

    const handleShowHistory = async (category) => {
        try {
            const history = await api.getCategoryHistory(category.id);
            setHistoryModal({ open: true, category, history });
        } catch (err) {
            console.error('Failed to fetch history:', err);
        }
    };

    // Separate system and user categories
    const systemCategories = categories.filter(c => c.is_system);

    // Sort user categories: those with monthly_amount > 0 first, then alphabetically
    const userCategories = categories
        .filter(c => !c.is_system)
        .sort((a, b) => {
            // First, prioritize categories with monthly amounts
            if (a.monthly_amount > 0 && b.monthly_amount === 0) return -1;
            if (a.monthly_amount === 0 && b.monthly_amount > 0) return 1;
            // Then sort alphabetically
            return a.name.localeCompare(b.name);
        });

    // Sort accounts alphabetically
    const sortedAccounts = [...accounts].sort((a, b) => a.name.localeCompare(b.name));

    return (
        <div className="configuration-page">
            <div className="config-header">
                <h1>⚙️ Configuration</h1>
                <div className="header-right">
                    <div className="monthly-income-field">
                        <label>Monthly Income:</label>
                        {isEditingIncome ? (
                            <input
                                type="number"
                                value={monthlyIncome}
                                onChange={(e) => setMonthlyIncome(e.target.value)}
                                onBlur={async () => {
                                    // Through the store so the header's income updates too
                                    await useConfigStore.getState().updateSettings({ monthly_income: monthlyIncome });
                                    setIsEditingIncome(false);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.target.blur();
                                    }
                                }}
                                autoFocus
                                className="income-input"
                            />
                        ) : (
                            <button
                                type="button"
                                className="income-value"
                                onClick={() => setIsEditingIncome(true)}
                                title="Click to edit"
                                aria-label="Edit monthly income"
                            >
                                ${parseFloat(monthlyIncome || 0).toLocaleString()}
                            </button>
                        )}
                    </div>
                    <label className="show-hidden-toggle">
                        <input
                            type="checkbox"
                            checked={showHidden}
                            onChange={toggleShowHidden}
                        />
                        <span>Show archived items</span>
                    </label>
                </div>
            </div>

            {error && (
                <div className="error-banner">
                    <span>⚠️ {error}</span>
                    <button onClick={clearError}>×</button>
                </div>
            )}

            <div className="config-tabs">
                <button
                    className={`tab ${activeTab === 'accounts' ? 'active' : ''}`}
                    onClick={() => setActiveTab('accounts')}
                >
                    <img src={DEFAULT_ICONS.account} alt="" className="tab-icon" />
                    Accounts
                </button>
                <button
                    className={`tab ${activeTab === 'categories' ? 'active' : ''}`}
                    onClick={() => setActiveTab('categories')}
                >
                    <img src={DEFAULT_ICONS.category} alt="" className="tab-icon" />
                    Categories
                </button>
                <button
                    className={`tab ${activeTab === 'settings' ? 'active' : ''}`}
                    onClick={() => setActiveTab('settings')}
                >
                    ⚙️ Settings
                </button>
            </div>

            <div className="config-content">
                {activeTab === 'accounts' && (
                    <div className="accounts-section">
                        <div className="section-header">
                            <h2>
                                Accounts <span className="count-badge">({sortedAccounts.length})</span>
                            </h2>
                            <button
                                className="btn btn-primary"
                                onClick={() => setAccountModal({ open: true, account: null, icon: null })}
                            >
                                + Add Account
                            </button>
                        </div>

                        <div className="items-grid">
                            {sortedAccounts.length === 0 ? (
                                <div className="empty-state">
                                    <img src={DEFAULT_ICONS.account} alt="" className="empty-icon-img" />
                                    <p>No accounts yet. Add your first account!</p>
                                </div>
                            ) : (
                                sortedAccounts.map((account) => (
                                    <AccountCard
                                        key={account.id}
                                        account={account}
                                        onEdit={() => setAccountModal({ open: true, account, icon: account.icon })}
                                        onToggleHidden={() => handleToggleAccountHidden(account)}
                                        onDelete={() => setDeleteModal({ open: true, type: 'account', item: account })}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'categories' && (
                    <div className="categories-section">
                        {/* System Categories */}
                        <div className="section-header">
                            <h2>🔒 System Categories</h2>
                        </div>
                        <div className="items-grid">
                            {systemCategories.map((category) => (
                                <div key={category.id} className="item-card system-item">
                                    <div className="item-icon">
                                        <IconDisplay icon={category.icon} fallback={DEFAULT_ICONS.category} className="custom-icon" />
                                    </div>
                                    <div className="item-info">
                                        <h3>{displayCategoryName(category.name)}</h3>
                                        <span className="system-badge">System</span>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* User Categories */}
                        <div className="section-header section-header-spaced">
                            <h2>
                                <img src={DEFAULT_ICONS.category} alt="" className="section-icon" />
                                Categories <span className="count-badge">({userCategories.length})</span>
                            </h2>
                            <button
                                className="btn btn-primary"
                                onClick={() => setCategoryModal({ open: true, category: null, icon: null })}
                            >
                                + Add Category
                            </button>
                        </div>

                        <div className="items-grid">
                            {userCategories.length === 0 ? (
                                <div className="empty-state">
                                    <img src={DEFAULT_ICONS.category} alt="" className="empty-icon-img" />
                                    <p>No categories yet. Add your first category!</p>
                                </div>
                            ) : (
                                userCategories.map((category) => (
                                    <CategoryCard
                                        key={category.id}
                                        category={category}
                                        onEdit={() => setCategoryModal({ open: true, category, icon: category.icon })}
                                        onToggleHidden={() => handleToggleCategoryHidden(category)}
                                        onDelete={() => setDeleteModal({ open: true, type: 'category', item: category })}
                                        onShowHistory={() => handleShowHistory(category)}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'settings' && (
                    <div className="settings-section">
                        <div className="section-header">
                            <h2>⚙️ Settings</h2>
                        </div>

                        <div className="settings-grid">
                            {/* Display Settings */}
                            <div className="setting-group">
                                <h3>📊 Display Settings</h3>

                                <div className="setting-item">
                                    <label>Default Page Size (Transactions)</label>
                                    <div className="setting-input-row">
                                        <input
                                            type="number"
                                            min="10"
                                            max="500"
                                            value={settings.default_transactions_page_size || 50}
                                            onChange={async (e) => {
                                                const value = Math.max(10, Math.min(500, parseInt(e.target.value) || 50));
                                                await api.updateSettings({ default_transactions_page_size: value.toString() });
                                                fetchAll();
                                            }}
                                            className="setting-number-input"
                                        />
                                        <span className="setting-unit">records</span>
                                    </div>
                                    <p className="setting-hint">Number of transactions to load initially (10-500)</p>
                                </div>

                                <div className="setting-item">
                                    <label>Default Page Size (Transfers)</label>
                                    <div className="setting-input-row">
                                        <input
                                            type="number"
                                            min="10"
                                            max="500"
                                            value={settings.default_transfers_page_size || 50}
                                            onChange={async (e) => {
                                                const value = Math.max(10, Math.min(500, parseInt(e.target.value) || 50));
                                                await api.updateSettings({ default_transfers_page_size: value.toString() });
                                                fetchAll();
                                            }}
                                            className="setting-number-input"
                                        />
                                        <span className="setting-unit">records</span>
                                    </div>
                                    <p className="setting-hint">Number of transfers to load initially (10-500)</p>
                                </div>
                            </div>

                            {/* System Information */}
                            <div className="setting-group">
                                <h3>💾 System Information</h3>

                                <div className="setting-item">
                                    <label>Database Path</label>
                                    <div className="setting-value">
                                        <code>{settings.database_path || 'Loading...'}</code>
                                    </div>
                                    <p className="setting-hint">Database location (read-only)</p>
                                </div>
                            </div>

                            {/* Data Backup */}
                            <div className="setting-group">
                                <h3>📦 Data Backup</h3>
                                <p className="setting-hint">Export your accounts and categories to a JSON file for backup, or import from a previous backup.</p>
                                <div className="backup-actions">
                                    <button
                                        className="btn btn-primary"
                                        onClick={async () => {
                                            try {
                                                const data = await api.exportBackup();
                                                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                                                const url = URL.createObjectURL(blob);
                                                const a = document.createElement('a');
                                                a.href = url;
                                                a.download = `moneywise-backup-${new Date().toISOString().split('T')[0]}.json`;
                                                a.click();
                                                URL.revokeObjectURL(url);
                                            } catch (err) {
                                                showToast('Export failed: ' + err.message);
                                            }
                                        }}
                                    >
                                        ⬇️ Export Data
                                    </button>
                                    <label className="btn btn-secondary import-btn">
                                        ⬆️ Import Data
                                        <input
                                            type="file"
                                            accept=".json"
                                            style={{ display: 'none' }}
                                            onChange={async (e) => {
                                                const file = e.target.files?.[0];
                                                if (!file) return;
                                                try {
                                                    const text = await file.text();
                                                    const data = JSON.parse(text);
                                                    const result = await api.importBackup(data);
                                                    showToast(result.message, 'success');
                                                    fetchAll();
                                                } catch (err) {
                                                    showToast('Import failed: ' + err.message);
                                                }
                                                e.target.value = '';
                                            }}
                                        />
                                    </label>
                                </div>
                            </div>

                            <ClaudeConnectorSetting />
                        </div>
                    </div>
                )}
            </div>

            {/* Account Modal */}
            <Modal
                isOpen={accountModal.open}
                onClose={() => setAccountModal({ open: false, account: null, icon: null })}
                title={accountModal.account ? 'Edit Account' : 'New Account'}
            >
                <form onSubmit={handleSaveAccount}>
                    <IconPicker
                        value={accountModal.icon}
                        onChange={(icon) => setAccountModal(prev => ({ ...prev, icon }))}
                        label="Icon (optional)"
                    />
                    <div className="form-group">
                        <label>Account Name</label>
                        <input
                            name="name"
                            type="text"
                            placeholder="Enter account name"
                            defaultValue={accountModal.account?.name || ''}
                            required
                            autoFocus
                        />
                    </div>
                    <div className="form-group">
                        <label>Account Type</label>
                        <select
                            name="type"
                            defaultValue={accountModal.account?.type || 'bank'}
                        >
                            {Object.entries(ACCOUNT_TYPES).map(([key, { label }]) => (
                                <option key={key} value={key}>{label}</option>
                            ))}
                        </select>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={() => setAccountModal({ open: false, account: null, icon: null })}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary">
                            {accountModal.account ? 'Save Changes' : 'Create Account'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Category Modal */}
            <Modal
                isOpen={categoryModal.open}
                onClose={() => setCategoryModal({ open: false, category: null, icon: null })}
                title={categoryModal.category ? 'Edit Category' : 'New Category'}
            >
                <form onSubmit={handleSaveCategory}>
                    <IconPicker
                        value={categoryModal.icon}
                        onChange={(icon) => setCategoryModal(prev => ({ ...prev, icon }))}
                        label="Icon (optional)"
                    />
                    <div className="form-group">
                        <label>Category Name</label>
                        <input
                            name="name"
                            type="text"
                            placeholder="Enter category name"
                            defaultValue={categoryModal.category?.name || ''}
                            required
                            autoFocus
                        />
                    </div>
                    <div className="form-group">
                        <label>Monthly Budget Amount</label>
                        <input
                            name="monthly_amount"
                            type="number"
                            step="0.01"
                            min="0"
                            placeholder="0.00"
                            defaultValue={categoryModal.category?.monthly_amount || ''}
                        />
                    </div>
                    <div className="form-group">
                        <label className="fixed-funding-toggle">
                            <input
                                name="fixed_funding"
                                type="checkbox"
                                defaultChecked={!!categoryModal.category?.fixed_funding}
                            />
                            <span>Add this amount every month</span>
                        </label>
                        <p className="fixed-funding-hint">
                            For savings-style envelopes. Fund Categories adds the full amount each month
                            instead of topping the balance up to it.
                        </p>
                    </div>
                    <div className="form-group">
                        <label className="fixed-funding-toggle">
                            <input
                                name="on_dashboard"
                                type="checkbox"
                                defaultChecked={!!categoryModal.category?.on_dashboard}
                            />
                            <span>Show on dashboard</span>
                        </label>
                        <p className="fixed-funding-hint">
                            For temporary envelopes (a trip, a party). The regular monthly envelopes
                            and Anitha/Vishnu always show.
                        </p>
                    </div>
                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={() => setCategoryModal({ open: false, category: null, icon: null })}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary">
                            {categoryModal.category ? 'Save Changes' : 'Create Category'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <ConfirmModal
                isOpen={deleteModal.open}
                onClose={() => setDeleteModal({ open: false, type: null, item: null })}
                onConfirm={() => {
                    if (deleteModal.type === 'account') handleDeleteAccount();
                    else if (deleteModal.type === 'category') handleDeleteCategory();
                }}
                title={`Delete ${deleteModal.type}?`}
                message={`Are you sure you want to delete "${deleteModal.item?.name}"? This cannot be undone.`}
            />

            {/* History Modal */}
            <Modal
                isOpen={historyModal.open}
                onClose={() => setHistoryModal({ open: false, category: null, history: [] })}
                title={`Rename History: ${historyModal.category?.name}`}
            >
                {historyModal.history.length === 0 ? (
                    <p className="no-history">No rename history for this category.</p>
                ) : (
                    <div className="history-list">
                        {historyModal.history.map((item, index) => (
                            <div key={index} className="history-item">
                                <span className="history-change">
                                    <span className="old-name">{item.old_name}</span>
                                    <span className="arrow">→</span>
                                    <span className="new-name">{item.new_name}</span>
                                </span>
                                <span className="history-date">
                                    {new Date(item.changed_at).toLocaleDateString()}
                                </span>
                            </div>
                        ))}
                    </div>
                )}
                <div className="modal-actions">
                    <button className="btn btn-secondary" onClick={() => setHistoryModal({ open: false, category: null, history: [] })}>
                        Close
                    </button>
                </div>
            </Modal>
        </div>
    );
}

// ==================== CARD COMPONENTS ====================

function AccountCard({ account, onEdit, onToggleHidden, onDelete }) {
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setMenuOpen(false);
            }
        }
        if (menuOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [menuOpen]);

    return (
        <div
            className={`item-card clickable ${account.is_hidden ? 'archived-item' : ''}`}
            onClick={onEdit}
        >
            <div className="item-icon">
                <img
                    src={account.icon || '/icons/briefcase.png'}
                    alt=""
                    className="custom-icon"
                />
            </div>
            <div className="item-info">
                <h3>
                    {account.name}
                    {account.is_hidden ? <span className="archived-badge">Archived</span> : null}
                </h3>
                <span className="item-type">
                    {ACCOUNT_TYPES[account.type]?.label || account.type}
                </span>
            </div>
            <button
                className={`archive-toggle ${account.is_hidden ? 'is-archived' : ''}`}
                onClick={(e) => { e.stopPropagation(); onToggleHidden(); }}
                title={account.is_hidden ? 'Unarchive account' : 'Archive account'}
            >
                📦
            </button>
            <div className="item-menu" ref={menuRef}>
                <button
                    className="menu-trigger"
                    onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}
                    title="More actions"
                >
                    ⋮
                </button>
                {menuOpen && (
                    <div className="menu-dropdown">
                        <button onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onToggleHidden(); }}>
                            📦 {account.is_hidden ? 'Unarchive' : 'Archive'}
                        </button>
                        <button className="danger" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}>
                            🗑️ Delete
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

function CategoryCard({ category, onEdit, onToggleHidden, onDelete, onShowHistory }) {
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        function handleClickOutside(event) {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setMenuOpen(false);
            }
        }
        if (menuOpen) {
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }
    }, [menuOpen]);

    return (
        <div
            className={`item-card clickable ${category.is_hidden ? 'archived-item' : ''}`}
            onClick={onEdit}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onEdit();
                }
            }}
            role="button"
            tabIndex={0}
        >
            <div className="item-icon">
                <IconDisplay icon={category.icon} fallback="/icons/cat.png" className="custom-icon" />
            </div>
            <div className="item-info">
                <h3>
                    {category.name}
                    {category.is_hidden ? <span className="archived-badge">Archived</span> : null}
                </h3>
                {category.monthly_amount > 0 && (
                    <span className="monthly-amount">
                        ${category.monthly_amount.toFixed(2)}/mo{category.fixed_funding ? ' · added monthly' : ''}
                    </span>
                )}
            </div>
            <button
                className={`archive-toggle ${category.is_hidden ? 'is-archived' : ''}`}
                onClick={(e) => { e.stopPropagation(); onToggleHidden(); }}
                title={category.is_hidden ? 'Unarchive category' : 'Archive category'}
            >
                📦
            </button>
            <div className="item-menu" ref={menuRef}>
                <button
                    className="menu-trigger"
                    onClick={(e) => { e.stopPropagation(); setMenuOpen(!menuOpen); }}
                    title="More actions"
                >
                    ⋮
                </button>
                {menuOpen && (
                    <div className="menu-dropdown">
                        <button onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onToggleHidden(); }}>
                            📦 {category.is_hidden ? 'Unarchive' : 'Archive'}
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onShowHistory(); }}>
                            📜 Rename History
                        </button>
                        <button className="danger" onClick={(e) => { e.stopPropagation(); setMenuOpen(false); onDelete(); }}>
                            🗑️ Delete
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

// Phone/web access through the claude.ai connector (OAuth); revoke if a device is lost
function ClaudeConnectorSetting() {
    const [status, setStatus] = useState(null);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        api.getOAuthConnections()
            .then(setStatus)
            .catch((err) => showToast('Could not load Claude connections: ' + err.message));
    }, [reloadKey]);

    const handleRevoke = async () => {
        try {
            const result = await api.revokeAllOAuth();
            showToast(`Revoked ${result.revoked} connection(s)`, 'success');
            setReloadKey((k) => k + 1);
        } catch (err) {
            showToast('Revoke failed: ' + err.message);
        }
    };

    const connections = status?.connections || [];

    return (
        <div className="setting-group">
            <h3>📱 Claude Connector (web &amp; phone)</h3>
            {status && !status.enabled ? (
                <p className="setting-hint">Disabled: set MONEYWISE_PASSWORD to allow claude.ai to connect.</p>
            ) : (
                <>
                    <p className="setting-hint">
                        Signed-in claude.ai connectors. Revoking signs them all out; Claude desktop's bridge is not affected.
                    </p>
                    <ul className="connector-list">
                        {connections.length === 0 && <li className="setting-hint">No active connections</li>}
                        {connections.map((c) => (
                            <li key={`${c.client_id}-${c.connected_at}`}>
                                <strong>{c.client_name || 'Unnamed client'}</strong>
                                <span className="setting-hint">
                                    {' '}connected {new Date(c.connected_at).toLocaleDateString()}, last refreshed {new Date(c.last_refresh_at).toLocaleString()}
                                </span>
                            </li>
                        ))}
                    </ul>
                    <div className="backup-actions">
                        <button
                            className="btn btn-danger"
                            disabled={connections.length === 0}
                            onClick={() => setConfirmOpen(true)}
                        >
                            Revoke all access
                        </button>
                    </div>
                </>
            )}
            <ConfirmModal
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onConfirm={handleRevoke}
                title="Revoke Claude access?"
                message="Every claude.ai connector (web and phone) is signed out at once. To use it again, reconnect in claude.ai and sign in with your password."
                confirmText="Revoke"
            />
        </div>
    );
}
