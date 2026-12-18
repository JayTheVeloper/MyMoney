package com.example.data

import androidx.room.Entity
import androidx.room.PrimaryKey

val CURRENCY_OPTIONS = listOf("₱", "$", "€", "£", "¥")

val INVESTMENT_TYPES = listOf(
    "Stocks",
    "Funds",
    "Bonds",
    "Crypto",
    "Bank account",
    "Time deposit",
    "Property",
    "Other",
)

enum class FinanceTab(val label: String) {
    INVESTMENTS("Investments"),
    HISTORY("History"),
    PROJECTION("Projection"),
    PLANS("Plans"),
}

sealed interface UiState<out T> {
    data object Loading : UiState<Nothing>
    data class Success<T>(val data: T) : UiState<T>
    data class Error(val message: String) : UiState<Nothing>
}

@Entity(tableName = "user_settings")
data class UserSettings(
    @PrimaryKey val id: Int = 1,
    val currency: String = "₱",
    val projMode: String = "",
    val projStart: Double = 0.0,
    val projMonthly: Double = 5000.0,
    val projRate: Double = 6.0,
    val projYears: Long = 20L,
)

@Entity(tableName = "investments")
data class Investment(
    @PrimaryKey val id: String = "",
    val name: String = "",
    val type: String = "Stocks",
    val invested: Double = 0.0,
    val value: Double = 0.0,
    val rate: Double? = null,
    val createdAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "transactions")
data class MoneyTransaction(
    @PrimaryKey val id: String = "",
    val holdingId: String = "",
    val date: String = "",
    val kind: String = "dep",
    val amount: Double = 0.0,
    val note: String? = null,
    val createdAtMillis: Long = System.currentTimeMillis(),
)

@Entity(tableName = "plans")
data class SavingsPlan(
    @PrimaryKey val id: String = "",
    val name: String = "",
    val target: Double = 0.0,
    val targetDate: String? = null,
    val saved: Double = 0.0,
    val monthly: Double = 0.0,
    val rate: Double = 3.0,
    val createdAtMillis: Long = System.currentTimeMillis(),
)

data class MoneyDashboardData(
    val settings: UserSettings,
    val investments: List<Investment>,
    val transactions: List<MoneyTransaction>,
    val plans: List<SavingsPlan>,
)
