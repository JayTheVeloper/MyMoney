import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CURRENCY_MAP } from './data/currencies';
import { evaluatePortfolio } from './services/financeMath';
import { createUid, todayIso } from './services/migration';
import {
  registerBackButtonHandler,
  scheduleMaturityNotifications,
  syncNativeStatusBar,
} from './services/nativeBridge';
import {
  fetchLatestRates,
  rebaseRatesCache,
  shouldAutoRefreshRates,
} from './services/ratesProvider';
import { loadAppState, saveAppState } from './services/storage';
import type {
  AppState,
  CurrencyCode,
  Holding,
  SavingsPlan,
  Transaction,
  TransactionKind,
} from './types/finance';
import { BackupSheet } from './components/BackupSheet';
import { BottomSheet } from './components/BottomSheet';
import { CategoriesSheet } from './components/CategoriesSheet';
import { HoldingDetailSheet } from './components/HoldingDetailSheet';
import { HoldingSheet } from './components/HoldingSheet';
import { PinLockOverlay } from './components/PinLockOverlay';
import { PlanSheet } from './components/PlanSheet';
import { TransactionSheet } from './components/TransactionSheet';
import { HistoryTab } from './tabs/HistoryTab';
import { HomeTab } from './tabs/HomeTab';
import { InvestmentsTab } from './tabs/InvestmentsTab';
import { PlansTab } from './tabs/PlansTab';
import { ProjectionTab } from './tabs/ProjectionTab';
import { SettingsTab } from './tabs/SettingsTab';

type TabKey = 'home' | 'investments' | 'history' | 'projection' | 'plans' | 'settings';

interface SnackbarState {
  message: string;
  undo?: () => void;
}

function appendOrUpdateSnapshot(state: AppState): AppState {
  const summary = evaluatePortfolio(state, false);
  const date = todayIso();
  const nextSnap = {
    date,
    totalBaseValue: summary.totalBaseValue,
    totalBaseInvested: summary.totalBaseInvested,
    timestamp: Date.now(),
  };
  const existingIdx = state.snapshots.findIndex((s) => s.date === date);
  const snapshots =
    existingIdx >= 0
      ? state.snapshots.map((s, idx) => (idx === existingIdx ? nextSnap : s))
      : [...state.snapshots, nextSnap].slice(-120);
  return { ...state, snapshots };
}

export function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [tab, setTab] = useState<TabKey>('home');
  const [unlocked, setUnlocked] = useState(true);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  // Sheet states
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [holdingSheetOpen, setHoldingSheetOpen] = useState(false);
  const [editingHolding, setEditingHolding] = useState<Holding | null>(null);
  const [detailHoldingId, setDetailHoldingId] = useState<string | null>(null);
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [txInitialHoldingId, setTxInitialHoldingId] = useState<string | undefined>(undefined);
  const [txInitialKind, setTxInitialKind] = useState<TransactionKind>('dep');
  const [planSheetOpen, setPlanSheetOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SavingsPlan | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  // FX & Snackbar
  const [fetchingRates, setFetchingRates] = useState(false);
  const [ratesMessage, setRatesMessage] = useState('');
  const [snackbar, setSnackbar] = useState<SnackbarState | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const snackTimerRef = useRef<number | null>(null);
  const hiddenAtRef = useRef<number>(0);

  const showSnackbar = useCallback((message: string, undo?: () => void) => {
    if (snackTimerRef.current) window.clearTimeout(snackTimerRef.current);
    setSnackbar({ message, undo });
    snackTimerRef.current = window.setTimeout(() => {
      setSnackbar(null);
    }, 5500);
  }, []);

  // Load persisted state once
  useEffect(() => {
    let alive = true;
    loadAppState().then(({ state: loaded, migratedFromV1, recoveredWarning }) => {
      if (!alive) return;
      setState(loaded);
      if (loaded.pin.enabled) {
        setUnlocked(false);
      }
      if (migratedFromV1) {
        showSnackbar('Upgraded your existing My Money data to v2.');
      } else if (recoveredWarning) {
        showSnackbar(recoveredWarning);
      }
    });
    return () => {
      alive = false;
    };
  }, [showSnackbar]);

  // Listen to OS color scheme changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveDark = useMemo(() => {
    if (!state) return systemDark;
    if (state.settings.theme === 'dark') return true;
    if (state.settings.theme === 'light') return false;
    return systemDark;
  }, [state, systemDark]);

  useEffect(() => {
    const root = document.documentElement;
    if (!state || state.settings.theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', state.settings.theme);
    }
    syncNativeStatusBar(effectiveDark);
  }, [state?.settings.theme, effectiveDark]);

  // Debounced IndexedDB persistence
  const commitState = useCallback((updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = { ...updater(prev), updatedAt: Date.now() };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        saveAppState(next).catch(() => undefined);
      }, 220);
      return next;
    });
  }, []);

  // Flush pending save & PIN auto-lock on background
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        if (state) saveAppState(state).catch(() => undefined);
      } else if (document.visibilityState === 'visible' && state?.pin.enabled && hiddenAtRef.current > 0) {
        const elapsedMin = (Date.now() - hiddenAtRef.current) / 60000;
        if (elapsedMin >= (state.pin.autoLockMinutes || 0)) {
          setUnlocked(false);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [state]);

  // Silent daily auto-refresh FX rates when online
  const refreshRates = useCallback(
    async (silent = false) => {
      if (!state) return;
      if (!silent) {
        setFetchingRates(true);
        setRatesMessage('');
      }
      try {
        const result = await fetchLatestRates(state.settings.baseCurrency);
        commitState((prev) => ({
          ...prev,
          rates: {
            ...prev.rates,
            base: prev.settings.baseCurrency,
            rates: { ...prev.rates.rates, ...result.ratesToBase },
            lastFetchedAt: result.fetchedAt,
            providerName: result.providerName,
            sourceNotice: result.sourceNotice,
          },
        }));
        if (!silent) {
          setRatesMessage(`Updated from ${result.providerName}.`);
        }
      } catch {
        if (!silent) {
          setRatesMessage('Offline or unavailable — continuing with saved rates.');
        }
      } finally {
        if (!silent) setFetchingRates(false);
      }
    },
    [state, commitState],
  );

  useEffect(() => {
    if (!state) return;
    if (shouldAutoRefreshRates(state.rates)) {
      refreshRates(true);
    }
    // Only check on initial load or base currency switch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.settings.baseCurrency, Boolean(state)]);

  // Android back button handler
  useEffect(() => {
    return registerBackButtonHandler(() => {
      if (backupOpen) {
        setBackupOpen(false);
        return true;
      }
      if (categoriesOpen) {
        setCategoriesOpen(false);
        return true;
      }
      if (planSheetOpen) {
        setPlanSheetOpen(false);
        return true;
      }
      if (txSheetOpen) {
        setTxSheetOpen(false);
        return true;
      }
      if (holdingSheetOpen) {
        setHoldingSheetOpen(false);
        return true;
      }
      if (detailHoldingId) {
        setDetailHoldingId(null);
        return true;
      }
      if (quickMenuOpen) {
        setQuickMenuOpen(false);
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
  }, [
    backupOpen,
    categoriesOpen,
    planSheetOpen,
    txSheetOpen,
    holdingSheetOpen,
    detailHoldingId,
    quickMenuOpen,
    tab,
  ]);

  if (!state) {
    return (
      <div class="app-shell" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div class="mute">Loading My Money…</div>
      </div>
    );
  }

  if (state.pin.enabled && !unlocked) {
    return <PinLockOverlay pin={state.pin} onUnlock={() => setUnlocked(true)} />;
  }

  const baseCur = state.settings.baseCurrency;
  const displayCurrency: CurrencyCode =
    state.settings.useViewCurrency && state.settings.viewCurrency !== baseCur
      ? state.settings.viewCurrency
      : baseCur;

  const detailHolding = detailHoldingId
    ? state.holdings.find((h) => h.id === detailHoldingId) ?? null
    : null;

  const themeKey = `${effectiveDark ? 'dark' : 'light'}_${state.settings.theme}`;

  const handleSaveHolding = (data: {
    id?: string;
    name: string;
    categoryId: string;
    provider?: string;
    currency: CurrencyCode;
    invested: number;
    value: number;
    rate: number | null;
    taxPct?: number;
    recurringMonthly?: number;
    maturityDate?: string;
    icon?: Holding['icon'];
  }) => {
    const now = Date.now();
    commitState((prev) => {
      let holdings: Holding[];
      if (data.id) {
        holdings = prev.holdings.map((h) =>
          h.id === data.id ? { ...h, ...data, updatedAt: now } : h,
        );
      } else {
        const created: Holding = {
          id: createUid(),
          name: data.name,
          categoryId: data.categoryId,
          provider: data.provider,
          currency: data.currency,
          invested: data.invested,
          value: data.value,
          rate: data.rate,
          taxPct: data.taxPct,
          recurringMonthly: data.recurringMonthly,
          maturityDate: data.maturityDate,
          icon: data.icon,
          order: prev.holdings.length,
          createdAt: now,
          updatedAt: now,
        };
        holdings = [...prev.holdings, created];
      }
      const next = appendOrUpdateSnapshot({ ...prev, holdings });
      if (prev.settings.maturityNotifications) {
        scheduleMaturityNotifications(next.holdings, true).catch(() => undefined);
      }
      return next;
    });
    showSnackbar(data.id ? `Updated ${data.name}` : `Added ${data.name}`);
  };

  const handleDeleteHolding = (holdingId: string) => {
    const target = state.holdings.find((h) => h.id === holdingId);
    if (!target) return;
    const prevHoldings = state.holdings;
    const prevTx = state.transactions;
    const prevPlans = state.plans;

    commitState((prev) =>
      appendOrUpdateSnapshot({
        ...prev,
        holdings: prev.holdings.filter((h) => h.id !== holdingId),
        transactions: prev.transactions.filter((t) => t.holdingId !== holdingId),
        plans: prev.plans.map((p) => ({
          ...p,
          linkedHoldingIds: p.linkedHoldingIds.filter((id) => id !== holdingId),
        })),
      }),
    );

    showSnackbar(`Deleted ${target.name}`, () => {
      commitState((prev) =>
        appendOrUpdateSnapshot({
          ...prev,
          holdings: prevHoldings,
          transactions: prevTx,
          plans: prevPlans,
        }),
      );
    });
  };

  const handleRecordTx = (payload: {
    holdingId: string;
    kind: TransactionKind;
    amount: number;
    date: string;
    note: string;
    fxRate?: number;
    baseAmount?: number;
    feePct?: number;
  }) => {
    const now = Date.now();
    commitState((prev) => {
      const target = prev.holdings.find((h) => h.id === payload.holdingId);
      if (!target) return prev;

      const prevValue = target.value;
      const prevInvested = target.invested;
      let nextInvested = target.invested;
      let nextValue = target.value;

      if (payload.kind === 'dep') {
        nextInvested += payload.amount;
        nextValue += payload.amount;
      } else if (payload.kind === 'wd') {
        nextInvested = Math.max(0, target.invested - payload.amount);
        nextValue = Math.max(0, target.value - payload.amount);
      } else if (payload.kind === 'int') {
        nextValue += payload.amount;
      } else if (payload.kind === 'val') {
        nextValue = payload.amount;
      }

      const tx: Transaction = {
        id: createUid(),
        holdingId: payload.holdingId,
        date: payload.date,
        kind: payload.kind,
        amount: payload.amount,
        note: payload.note,
        fxRate: payload.fxRate,
        baseAmount: payload.baseAmount,
        feePct: payload.feePct,
        prevValue,
        prevInvested,
        createdAt: now,
      };

      const holdings = prev.holdings.map((h) =>
        h.id === payload.holdingId
          ? { ...h, invested: nextInvested, value: nextValue, updatedAt: now }
          : h,
      );

      return appendOrUpdateSnapshot({
        ...prev,
        holdings,
        transactions: [...prev.transactions, tx],
      });
    });
    showSnackbar('Entry recorded');
  };

  const handleDeleteTx = (txId: string) => {
    const tx = state.transactions.find((t) => t.id === txId);
    if (!tx) return;
    const prevHoldings = state.holdings;
    const prevTransactions = state.transactions;

    commitState((prev) => {
      const holdings = prev.holdings.map((h) => {
        if (h.id !== tx.holdingId) return h;
        if (tx.kind === 'dep') {
          return {
            ...h,
            invested: Math.max(0, h.invested - tx.amount),
            value: Math.max(0, h.value - tx.amount),
          };
        }
        if (tx.kind === 'wd') {
          return {
            ...h,
            invested: h.invested + tx.amount,
            value: h.value + tx.amount,
          };
        }
        if (tx.kind === 'int') {
          return {
            ...h,
            value: Math.max(0, h.value - tx.amount),
          };
        }
        // 'val': restore previous value if recorded
        return {
          ...h,
          value: tx.prevValue !== undefined ? tx.prevValue : h.value,
        };
      });

      return appendOrUpdateSnapshot({
        ...prev,
        holdings,
        transactions: prev.transactions.filter((t) => t.id !== txId),
      });
    });

    showSnackbar('Entry undone', () => {
      commitState((prev) =>
        appendOrUpdateSnapshot({
          ...prev,
          holdings: prevHoldings,
          transactions: prevTransactions,
        }),
      );
    });
  };

  const handleLogRecurring = (h: Holding) => {
    const amt = h.recurringMonthly || 0;
    if (amt <= 0) return;
    const ym = todayIso().slice(0, 7);
    commitState((prev) => {
      const holdings = prev.holdings.map((item) =>
        item.id === h.id
          ? {
              ...item,
              invested: item.invested + amt,
              value: item.value + amt,
              lastRecurringMonth: ym,
              updatedAt: Date.now(),
            }
          : item,
      );
      const tx: Transaction = {
        id: createUid(),
        holdingId: h.id,
        date: todayIso(),
        kind: 'dep',
        amount: amt,
        note: 'Monthly recurring deposit',
        createdAt: Date.now(),
      };
      return appendOrUpdateSnapshot({
        ...prev,
        holdings,
        transactions: [...prev.transactions, tx],
      });
    });
    showSnackbar(`Logged monthly deposit for ${h.name}`);
  };

  const handleMoveOrder = (holdingId: string, direction: -1 | 1) => {
    commitState((prev) => {
      const ordered = prev.holdings.slice().sort((a, b) => a.order - b.order);
      const idx = ordered.findIndex((h) => h.id === holdingId);
      const swapIdx = idx + direction;
      if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return prev;
      const tmp = ordered[idx];
      ordered[idx] = ordered[swapIdx];
      ordered[swapIdx] = tmp;
      const reindexed = ordered.map((h, i) => ({ ...h, order: i }));
      return { ...prev, holdings: reindexed };
    });
  };

  const handleDeletePlan = (planId: string) => {
    const target = state.plans.find((p) => p.id === planId);
    if (!target) return;
    const prevPlans = state.plans;
    commitState((prev) => ({
      ...prev,
      plans: prev.plans.filter((p) => p.id !== planId),
    }));
    showSnackbar(`Deleted plan "${target.name}"`, () => {
      commitState((prev) => ({ ...prev, plans: prevPlans }));
    });
  };

  const handleChangeBaseCurrency = (newBase: CurrencyCode) => {
    commitState((prev) => {
      const nextView =
        prev.settings.viewCurrency === newBase
          ? newBase === 'USD'
            ? 'PHP'
            : 'USD'
          : prev.settings.viewCurrency;
      const rebased = rebaseRatesCache(prev.rates, newBase);
      const nextState: AppState = {
        ...prev,
        settings: {
          ...prev.settings,
          baseCurrency: newBase,
          viewCurrency: nextView,
          useViewCurrency: false,
        },
        rates: rebased,
      };
      return appendOrUpdateSnapshot(nextState);
    });
  };

  return (
    <div class="app-shell">
      <header class="top-bar">
        <div class="top-bar-left">
          <div class="brand-mark" aria-hidden="true">
            {CURRENCY_MAP[displayCurrency]?.symbol.slice(0, 2) || '₱'}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 class="top-title">My Money</h1>
            <span class="top-subtitle">
              {tab === 'home'
                ? 'Overview · Offline'
                : tab === 'investments'
                  ? 'Investments'
                  : tab === 'history'
                    ? 'Deposit history'
                    : tab === 'projection'
                      ? 'Projection'
                      : tab === 'plans'
                        ? 'Savings plans'
                        : 'Settings & FX'}
            </span>
          </div>
        </div>

        <div class="top-actions">
          <button
            type="button"
            class={`cur-toggle-btn ${state.settings.useViewCurrency ? 'active' : ''}`}
            aria-label={`Switch display currency between ${baseCur} and ${state.settings.viewCurrency}`}
            onClick={() =>
              commitState((prev) => ({
                ...prev,
                settings: { ...prev.settings, useViewCurrency: !prev.settings.useViewCurrency },
              }))
            }
          >
            {displayCurrency} ⇄
          </button>

          <button
            type="button"
            class="icon-btn"
            aria-label={state.settings.privacyMode ? 'Show amounts' : 'Hide amounts'}
            title={state.settings.privacyMode ? 'Show amounts' : 'Hide amounts'}
            onClick={() =>
              commitState((prev) => ({
                ...prev,
                settings: { ...prev.settings, privacyMode: !prev.settings.privacyMode },
              }))
            }
          >
            {state.settings.privacyMode ? '🙈' : '👁'}
          </button>

          <button
            type="button"
            class="icon-btn"
            aria-label="Settings and exchange rates"
            style={{ color: tab === 'settings' ? 'var(--accent)' : undefined }}
            onClick={() => setTab(tab === 'settings' ? 'home' : 'settings')}
          >
            ⚙
          </button>
        </div>
      </header>

      <main class="main-content">
        {tab === 'home' && (
          <HomeTab
            state={state}
            displayCurrency={displayCurrency}
            themeKey={themeKey}
            onOpenHolding={(h) => setDetailHoldingId(h.id)}
            onLogRecurring={handleLogRecurring}
            onOpenAddHolding={() => {
              setEditingHolding(null);
              setHoldingSheetOpen(true);
            }}
            onOpenQuickTx={() => {
              setTxInitialHoldingId(undefined);
              setTxInitialKind('dep');
              setTxSheetOpen(true);
            }}
            onOpenBackup={() => setBackupOpen(true)}
            onDismissBackupReminder={() =>
              commitState((prev) => ({
                ...prev,
                settings: { ...prev.settings, backupReminderDismissedAt: Date.now() },
              }))
            }
            onGoTab={(t) => setTab(t)}
          />
        )}

        {tab === 'investments' && (
          <InvestmentsTab
            state={state}
            displayCurrency={displayCurrency}
            themeKey={themeKey}
            onAddHolding={() => {
              setEditingHolding(null);
              setHoldingSheetOpen(true);
            }}
            onOpenHolding={(h) => setDetailHoldingId(h.id)}
            onQuickTx={(holdingId) => {
              setTxInitialHoldingId(holdingId);
              setTxInitialKind('dep');
              setTxSheetOpen(true);
            }}
            onMoveOrder={handleMoveOrder}
            onUpdateSettings={(patch) =>
              commitState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
            }
            onManageCategories={() => setCategoriesOpen(true)}
          />
        )}

        {tab === 'history' && (
          <HistoryTab
            state={state}
            displayCurrency={displayCurrency}
            themeKey={themeKey}
            onAddTx={() => {
              setTxInitialHoldingId(undefined);
              setTxInitialKind('dep');
              setTxSheetOpen(true);
            }}
            onDeleteTx={handleDeleteTx}
          />
        )}

        {tab === 'projection' && (
          <ProjectionTab
            state={state}
            displayCurrency={displayCurrency}
            themeKey={themeKey}
            onUpdateProjection={(patch) =>
              commitState((prev) => ({ ...prev, projection: { ...prev.projection, ...patch } }))
            }
          />
        )}

        {tab === 'plans' && (
          <PlansTab
            state={state}
            displayCurrency={displayCurrency}
            onAddPlan={() => {
              setEditingPlan(null);
              setPlanSheetOpen(true);
            }}
            onEditPlan={(plan) => {
              setEditingPlan(plan);
              setPlanSheetOpen(true);
            }}
            onQuickUpdatePlan={(planId, patch) =>
              commitState((prev) => ({
                ...prev,
                plans: prev.plans.map((p) =>
                  p.id === planId ? { ...p, ...patch, updatedAt: Date.now() } : p,
                ),
              }))
            }
            onDeletePlan={handleDeletePlan}
          />
        )}

        {tab === 'settings' && (
          <SettingsTab
            state={state}
            fetchingRates={fetchingRates}
            ratesMessage={ratesMessage}
            onChangeBaseCurrency={handleChangeBaseCurrency}
            onUpdateSettings={(patch) =>
              commitState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
            }
            onRefreshRates={() => refreshRates(false)}
            onSetManualRate={(cur, rate) =>
              commitState((prev) => {
                const overrides = { ...prev.rates.manualOverrides };
                if (rate === null) delete overrides[cur];
                else overrides[cur] = rate;
                return { ...prev, rates: { ...prev.rates, manualOverrides: overrides } };
              })
            }
            onResetManualRates={() =>
              commitState((prev) => ({
                ...prev,
                rates: { ...prev.rates, manualOverrides: {} },
              }))
            }
            onManageCategories={() => setCategoriesOpen(true)}
            onOpenBackup={() => setBackupOpen(true)}
            onToggleMaturityNotifications={async (enabled) => {
              const res = await scheduleMaturityNotifications(state.holdings, enabled);
              commitState((prev) => ({
                ...prev,
                settings: { ...prev.settings, maturityNotifications: enabled },
              }));
              showSnackbar(
                enabled
                  ? res.scheduledCount > 0
                    ? `Scheduled ${res.scheduledCount} maturity reminders`
                    : 'Maturity reminders enabled'
                  : 'Maturity reminders turned off',
              );
            }}
            onUpdatePin={(pin) => commitState((prev) => ({ ...prev, pin }))}
          />
        )}
      </main>

      <button
        type="button"
        class="fab"
        aria-label="Quick add"
        onClick={() => setQuickMenuOpen(true)}
      >
        + Add
      </button>

      <nav class="bottom-nav" aria-label="Main navigation">
        {[
          { id: 'home', label: 'Home', glyph: '⌂' },
          { id: 'investments', label: 'Invest', glyph: '▤' },
          { id: 'history', label: 'History', glyph: '⇄' },
          { id: 'projection', label: 'Forecast', glyph: '↗' },
          { id: 'plans', label: 'Plans', glyph: '◎' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            class={`nav-item ${tab === item.id ? 'on' : ''}`}
            onClick={() => setTab(item.id as TabKey)}
          >
            <span style={{ fontSize: '18px', lineHeight: 1 }}>{item.glyph}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      {snackbar && (
        <div class="snackbar" role="status">
          <span>{snackbar.message}</span>
          {snackbar.undo && (
            <button
              type="button"
              onClick={() => {
                snackbar.undo?.();
                setSnackbar(null);
              }}
            >
              UNDO
            </button>
          )}
        </div>
      )}

      <BottomSheet open={quickMenuOpen} title="Quick action" onClose={() => setQuickMenuOpen(false)}>
        <div style={{ display: 'grid', gap: '10px' }}>
          <button
            type="button"
            class="btn pri"
            onClick={() => {
              setQuickMenuOpen(false);
              setTxInitialHoldingId(undefined);
              setTxInitialKind('dep');
              setTxSheetOpen(true);
            }}
          >
            Record deposit, withdrawal, interest, or value
          </button>
          <button
            type="button"
            class="btn"
            onClick={() => {
              setQuickMenuOpen(false);
              setEditingHolding(null);
              setHoldingSheetOpen(true);
            }}
          >
            Add new investment
          </button>
          <button
            type="button"
            class="btn"
            onClick={() => {
              setQuickMenuOpen(false);
              setEditingPlan(null);
              setPlanSheetOpen(true);
            }}
          >
            New savings plan
          </button>
        </div>
      </BottomSheet>

      <HoldingSheet
        open={holdingSheetOpen}
        holding={editingHolding}
        categories={state.categories}
        defaultCurrency={baseCur}
        onSave={handleSaveHolding}
        onClose={() => setHoldingSheetOpen(false)}
      />

      <HoldingDetailSheet
        open={Boolean(detailHolding)}
        holding={detailHolding}
        categories={state.categories}
        transactions={state.transactions}
        rates={state.rates}
        settings={state.settings}
        displayCurrency={displayCurrency}
        themeKey={themeKey}
        onClose={() => setDetailHoldingId(null)}
        onEdit={(h) => {
          setDetailHoldingId(null);
          setEditingHolding(h);
          setHoldingSheetOpen(true);
        }}
        onQuickTx={(holdingId, kind) => {
          setTxInitialHoldingId(holdingId);
          setTxInitialKind(kind);
          setTxSheetOpen(true);
        }}
        onTogglePin={(holdingId) =>
          commitState((prev) => ({
            ...prev,
            holdings: prev.holdings.map((h) =>
              h.id === holdingId ? { ...h, pinned: !h.pinned } : h,
            ),
          }))
        }
        onToggleArchive={(holdingId) =>
          commitState((prev) =>
            appendOrUpdateSnapshot({
              ...prev,
              holdings: prev.holdings.map((h) =>
                h.id === holdingId ? { ...h, archived: !h.archived } : h,
              ),
            }),
          )
        }
        onDelete={handleDeleteHolding}
        onDeleteTx={handleDeleteTx}
      />

      <TransactionSheet
        open={txSheetOpen}
        holdings={state.holdings}
        initialHoldingId={txInitialHoldingId}
        initialKind={txInitialKind}
        baseCurrency={baseCur}
        rates={state.rates}
        onSubmit={handleRecordTx}
        onClose={() => setTxSheetOpen(false)}
      />

      <PlanSheet
        open={planSheetOpen}
        plan={editingPlan}
        holdings={state.holdings}
        rates={state.rates}
        defaultCurrency={baseCur}
        onSave={(data) => {
          const now = Date.now();
          commitState((prev) => {
            if (data.id) {
              return {
                ...prev,
                plans: prev.plans.map((p) =>
                  p.id === data.id ? { ...p, ...data, updatedAt: now } : p,
                ),
              };
            }
            const created: SavingsPlan = {
              id: createUid(),
              name: data.name,
              currency: data.currency,
              target: data.target,
              date: data.date,
              saved: data.saved,
              monthly: data.monthly,
              rate: data.rate,
              linkedHoldingIds: data.linkedHoldingIds,
              icon: data.icon,
              createdAt: now,
              updatedAt: now,
            };
            return { ...prev, plans: [...prev.plans, created] };
          });
          showSnackbar(data.id ? `Updated ${data.name}` : `Added plan ${data.name}`);
        }}
        onClose={() => setPlanSheetOpen(false)}
      />

      <CategoriesSheet
        open={categoriesOpen}
        categories={state.categories}
        holdings={state.holdings}
        onSaveCategories={(cats) => commitState((prev) => ({ ...prev, categories: cats }))}
        onClose={() => setCategoriesOpen(false)}
      />

      <BackupSheet
        open={backupOpen}
        state={state}
        onRestore={(restored, version) => {
          setState(restored);
          saveAppState(restored).catch(() => undefined);
          showSnackbar(
            version === 1
              ? 'Imported and migrated v1 backup.'
              : 'Restored v2 backup.',
          );
        }}
        onMarkBackedUp={() =>
          commitState((prev) => ({
            ...prev,
            settings: { ...prev.settings, lastBackupAt: Date.now() },
          }))
        }
        onClose={() => setBackupOpen(false)}
      />
    </div>
  );
}
