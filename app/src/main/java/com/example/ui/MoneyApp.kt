package com.example.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ShowChart
import androidx.compose.material.icons.automirrored.outlined.ShowChart
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.SettingsBackupRestore
import androidx.compose.material.icons.outlined.AccountBalanceWallet
import androidx.compose.material.icons.outlined.Flag
import androidx.compose.material.icons.outlined.History
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.example.R
import com.example.data.FinanceTab
import com.example.data.MoneyRepository
import com.example.data.UiState
import com.example.ui.components.BackupRestoreSheet
import com.example.ui.components.CurrencySelectorButton
import com.example.ui.screens.HistoryScreen
import com.example.ui.screens.InvestmentsScreen
import com.example.ui.screens.PlansScreen
import com.example.ui.screens.ProjectionScreen

@Composable
fun AppNavigation() {
    MyMoneyDashboard()
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MyMoneyDashboard() {
    val viewModel: MoneyViewModel = viewModel(
        factory = viewModelFactory {
            initializer {
                val app = checkNotNull(this[APPLICATION_KEY]) {
                    "APPLICATION_KEY missing from CreationExtras"
                }
                MoneyViewModel(MoneyRepository(app))
            }
        },
    )

    val dashboardState by viewModel.dashboardState.collectAsStateWithLifecycle()
    val selectedTab by viewModel.selectedTab.collectAsStateWithLifecycle()
    val preselectedHoldingId by viewModel.preselectedHoldingId.collectAsStateWithLifecycle()

    val snackbarHostState = remember { SnackbarHostState() }
    var showBackupSheet by remember { mutableStateOf(false) }

    LaunchedEffect(viewModel) {
        viewModel.messages.collect { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    BackHandler(enabled = selectedTab != FinanceTab.INVESTMENTS) {
        viewModel.selectTab(FinanceTab.INVESTMENTS)
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 700.dp

        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            contentWindowInsets = WindowInsets.statusBars,
            snackbarHost = {
                SnackbarHost(
                    hostState = snackbarHostState,
                    modifier = Modifier.windowInsetsPadding(WindowInsets.navigationBars),
                )
            },
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.background,
                        titleContentColor = MaterialTheme.colorScheme.onBackground,
                    ),
                    title = {
                        Text(
                            text = stringResource(R.string.app_name),
                            style = MaterialTheme.typography.headlineMedium,
                        )
                    },
                    actions = {
                        val successData = (dashboardState as? UiState.Success)?.data
                        if (successData != null) {
                            CurrencySelectorButton(
                                selectedCurrency = successData.settings.currency,
                                onSelectCurrency = { newCur ->
                                    viewModel.updateCurrency(
                                        currency = newCur,
                                        currentSettings = successData.settings,
                                        hasInvestments = successData.investments.isNotEmpty(),
                                    )
                                },
                                modifier = Modifier.padding(end = 6.dp),
                            )
                        }
                        IconButton(
                            onClick = { showBackupSheet = true },
                            modifier = Modifier.testTag("backup_restore_button"),
                        ) {
                            Icon(
                                imageVector = Icons.Filled.SettingsBackupRestore,
                                contentDescription = stringResource(R.string.backup_and_restore),
                            )
                        }
                    },
                )
            },
            bottomBar = {
                if (!useRail) {
                    NavigationBar(
                        containerColor = MaterialTheme.colorScheme.surface,
                        windowInsets = WindowInsets.navigationBars,
                    ) {
                        FinanceTab.entries.forEach { tab ->
                            val selected = tab == selectedTab
                            NavigationBarItem(
                                selected = selected,
                                onClick = { viewModel.selectTab(tab) },
                                icon = {
                                    Icon(
                                        imageVector = tabIcon(tab, selected),
                                        contentDescription = tab.label,
                                    )
                                },
                                label = { Text(tab.label, maxLines = 1) },
                                modifier = Modifier.testTag("nav_${tab.name.lowercase()}"),
                            )
                        }
                    }
                }
            },
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
            ) {
                if (useRail) {
                    NavigationRail(
                        containerColor = MaterialTheme.colorScheme.surface,
                        modifier = Modifier
                            .fillMaxHeight()
                            .windowInsetsPadding(WindowInsets.navigationBars),
                    ) {
                        Spacer(Modifier.size(12.dp))
                        FinanceTab.entries.forEach { tab ->
                            val selected = tab == selectedTab
                            NavigationRailItem(
                                selected = selected,
                                onClick = { viewModel.selectTab(tab) },
                                icon = {
                                    Icon(
                                        imageVector = tabIcon(tab, selected),
                                        contentDescription = tab.label,
                                    )
                                },
                                label = { Text(tab.label) },
                                modifier = Modifier.testTag("nav_${tab.name.lowercase()}"),
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .then(
                            if (useRail) Modifier.windowInsetsPadding(WindowInsets.navigationBars) else Modifier
                        ),
                    contentAlignment = Alignment.TopCenter,
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .widthIn(max = 840.dp),
                    ) {
                        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                        when (val state = dashboardState) {
                            is UiState.Loading -> {
                                Box(
                                    modifier = Modifier.fillMaxSize(),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    CircularProgressIndicator()
                                }
                            }

                            is UiState.Error -> {
                                Box(
                                    modifier = Modifier
                                        .fillMaxSize()
                                        .padding(24.dp),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = state.message,
                                        style = MaterialTheme.typography.bodyLarge,
                                        color = MaterialTheme.colorScheme.error,
                                    )
                                }
                            }

                            is UiState.Success -> {
                                val data = state.data
                                when (selectedTab) {
                                    FinanceTab.INVESTMENTS -> InvestmentsScreen(
                                        currency = data.settings.currency,
                                        investments = data.investments,
                                        transactions = data.transactions,
                                        onAddInvestment = viewModel::addInvestment,
                                        onUpdateInvestment = viewModel::updateInvestment,
                                        onDeleteInvestment = viewModel::deleteInvestment,
                                        onAddWithdrawClick = viewModel::jumpToHistoryForHolding,
                                        modifier = Modifier.fillMaxSize(),
                                    )

                                    FinanceTab.HISTORY -> HistoryScreen(
                                        currency = data.settings.currency,
                                        investments = data.investments,
                                        transactions = data.transactions,
                                        preselectedHoldingId = preselectedHoldingId,
                                        onPreselectedConsumed = viewModel::clearPreselectedHolding,
                                        onRecordTransaction = viewModel::recordTransaction,
                                        onDeleteTransaction = { tx, _ ->
                                            viewModel.deleteTransaction(tx)
                                        },
                                        modifier = Modifier.fillMaxSize(),
                                    )

                                    FinanceTab.PROJECTION -> ProjectionScreen(
                                        settings = data.settings,
                                        investments = data.investments,
                                        onSaveProjectionSettings = { mode, start, monthly, rate, years ->
                                            viewModel.saveProjectionSettings(
                                                currentSettings = data.settings,
                                                projMode = mode,
                                                projStart = start,
                                                projMonthly = monthly,
                                                projRate = rate,
                                                projYears = years,
                                            )
                                        },
                                        modifier = Modifier.fillMaxSize(),
                                    )

                                    FinanceTab.PLANS -> PlansScreen(
                                        currency = data.settings.currency,
                                        plans = data.plans,
                                        onAddPlan = viewModel::addPlan,
                                        onUpdatePlan = viewModel::updatePlan,
                                        onDeletePlan = viewModel::deletePlan,
                                        modifier = Modifier.fillMaxSize(),
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showBackupSheet) {
        val currentData = (dashboardState as? UiState.Success)?.data
        val initialJson = remember(currentData) {
            if (currentData != null) viewModel.exportBackupJson(currentData) else "{}"
        }
        BackupRestoreSheet(
            initialBackupJson = initialJson,
            onRestoreJson = { jsonText, callback ->
                viewModel.restoreFromBackup(jsonText, callback)
            },
            onDismiss = { showBackupSheet = false },
        )
    }
}

private fun tabIcon(tab: FinanceTab, selected: Boolean) = when (tab) {
    FinanceTab.INVESTMENTS -> if (selected) Icons.Filled.AccountBalanceWallet else Icons.Outlined.AccountBalanceWallet
    FinanceTab.HISTORY -> if (selected) Icons.Filled.History else Icons.Outlined.History
    FinanceTab.PROJECTION -> if (selected) Icons.AutoMirrored.Filled.ShowChart else Icons.AutoMirrored.Outlined.ShowChart
    FinanceTab.PLANS -> if (selected) Icons.Filled.Flag else Icons.Outlined.Flag
}
