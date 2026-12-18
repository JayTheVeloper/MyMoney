package com.example.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.FinanceTab
import com.example.data.Investment
import com.example.data.MoneyDashboardData
import com.example.data.MoneyRepository
import com.example.data.MoneyTransaction
import com.example.data.UiState
import com.example.data.UserSettings
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class MoneyViewModel(
    private val repository: MoneyRepository,
) : ViewModel() {

    private val _selectedTab = MutableStateFlow(FinanceTab.INVESTMENTS)
    val selectedTab: StateFlow<FinanceTab> = _selectedTab.asStateFlow()

    private val _preselectedHoldingId = MutableStateFlow<String?>(null)
    val preselectedHoldingId: StateFlow<String?> = _preselectedHoldingId.asStateFlow()

    private val _messages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    val messages = _messages.asSharedFlow()

    val dashboardState: StateFlow<UiState<MoneyDashboardData>> = combine(
        repository.observeSettings(),
        repository.observeInvestments(),
        repository.observeTransactions(),
        repository.observePlans(),
    ) { settings, investments, transactions, plans ->
        MoneyDashboardData(
            settings = settings,
            investments = investments,
            transactions = transactions,
            plans = plans,
        )
    }
        .map<MoneyDashboardData, UiState<MoneyDashboardData>> { UiState.Success(it) }
        .catch { error ->
            if (error is CancellationException) throw error
            emit(UiState.Error(error.localizedMessage ?: "Failed to load local data"))
        }
        .stateIn(
            scope = viewModelScope,
            started = SharingStarted.WhileSubscribed(5000L),
            initialValue = UiState.Loading,
        )

    fun selectTab(tab: FinanceTab) {
        _selectedTab.value = tab
    }

    fun jumpToHistoryForHolding(holdingId: String) {
        _preselectedHoldingId.value = holdingId
        _selectedTab.value = FinanceTab.HISTORY
    }

    fun clearPreselectedHolding() {
        _preselectedHoldingId.value = null
    }

    fun updateCurrency(currency: String, currentSettings: UserSettings, hasInvestments: Boolean) {
        val mode = currentSettings.projMode.ifBlank { if (hasInvestments) "inv" else "custom" }
        saveSettings(
            currency = currency,
            projMode = mode,
            projStart = currentSettings.projStart,
            projMonthly = currentSettings.projMonthly,
            projRate = currentSettings.projRate,
            projYears = currentSettings.projYears,
        )
    }

    fun saveProjectionSettings(
        currentSettings: UserSettings,
        projMode: String,
        projStart: Double,
        projMonthly: Double,
        projRate: Double,
        projYears: Long,
    ) {
        saveSettings(
            currency = currentSettings.currency,
            projMode = projMode,
            projStart = projStart,
            projMonthly = projMonthly,
            projRate = projRate,
            projYears = projYears,
        )
    }

    private fun saveSettings(
        currency: String,
        projMode: String,
        projStart: Double,
        projMonthly: Double,
        projRate: Double,
        projYears: Long,
    ) {
        viewModelScope.launch {
            val result = repository.saveSettings(
                currency = currency,
                projMode = projMode,
                projStart = projStart,
                projMonthly = projMonthly,
                projRate = projRate,
                projYears = projYears,
            )
            handleResult(result)
        }
    }

    fun addInvestment(
        name: String,
        type: String,
        invested: Double,
        value: Double,
        rate: Double?,
    ) {
        viewModelScope.launch {
            val result = repository.addInvestment(name, type, invested, value, rate)
            handleResult(result, successMsg = "Investment added")
        }
    }

    fun updateInvestment(
        investmentId: String,
        name: String,
        type: String,
        invested: Double,
        value: Double,
        rate: Double?,
    ) {
        viewModelScope.launch {
            val result = repository.updateInvestment(investmentId, name, type, invested, value, rate)
            handleResult(result, successMsg = "Investment updated")
        }
    }

    fun deleteInvestment(investmentId: String) {
        viewModelScope.launch {
            val result = repository.deleteInvestment(investmentId)
            handleResult(result, successMsg = "Investment deleted")
        }
    }

    fun recordTransaction(
        holding: Investment,
        kind: String,
        amount: Double,
        date: String,
        note: String?,
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit,
    ) {
        viewModelScope.launch {
            val result = repository.recordTransaction(holding, kind, amount, date, note)
            if (result.isSuccess) {
                val action = if (kind == "dep") "Deposit" else "Withdrawal"
                onSuccess("$action recorded for ${holding.name}.")
            } else {
                onError(result.exceptionOrNull()?.localizedMessage ?: "Failed to save entry")
            }
        }
    }

    fun deleteTransaction(tx: MoneyTransaction) {
        viewModelScope.launch {
            val result = repository.deleteTransaction(tx)
            handleResult(result, successMsg = "Entry deleted and undone on holding")
        }
    }

    fun addPlan(
        name: String,
        target: Double,
        targetDate: String?,
        saved: Double,
        monthly: Double,
        rate: Double,
    ) {
        viewModelScope.launch {
            val result = repository.addPlan(name, target, targetDate, saved, monthly, rate)
            handleResult(result, successMsg = "Savings plan created")
        }
    }

    fun updatePlan(
        planId: String,
        saved: Double,
        monthly: Double,
        rate: Double,
    ) {
        viewModelScope.launch {
            val result = repository.updatePlan(planId, saved, monthly, rate)
            handleResult(result)
        }
    }

    fun deletePlan(planId: String) {
        viewModelScope.launch {
            val result = repository.deletePlan(planId)
            handleResult(result, successMsg = "Savings plan deleted")
        }
    }

    fun exportBackupJson(data: MoneyDashboardData): String = repository.exportBackupJson(data)

    fun restoreFromBackup(
        jsonText: String,
        onComplete: (Boolean, String) -> Unit,
    ) {
        viewModelScope.launch {
            val result = repository.restoreFromBackupJson(jsonText)
            if (result.isSuccess) {
                onComplete(true, "Backup restored.")
            } else {
                onComplete(false, "That text isn’t a valid backup.")
            }
        }
    }

    private suspend fun handleResult(result: Result<Unit>, successMsg: String? = null) {
        if (result.isSuccess) {
            if (successMsg != null) _messages.emit(successMsg)
        } else {
            _messages.emit(result.exceptionOrNull()?.localizedMessage ?: "Unable to save change")
        }
    }
}
