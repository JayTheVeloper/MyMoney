package com.example.data

import java.text.NumberFormat
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong

data class ProjectionItemInput(
    val name: String,
    val value: Double,
    val rate: Double,
)

data class ProjectionResult(
    val annualPoints: List<Double>,
    val finalBalance: Double,
    val totalPutIn: Double,
    val partBalances: List<Double>,
    val newSavingsBalance: Double,
)

data class PlanProgressInfo(
    val monthsRemaining: Int,
    val requiredMonthlyPayment: Double,
    val monthsToReach: Int,
    val canReach: Boolean,
    val isDone: Boolean,
    val estimatedCompletionLabel: String,
    val targetDateLabel: String?,
)

object FinanceMath {

    fun formatMoney(currency: String, amount: Double): String {
        val rounded = abs(amount).roundToLong()
        val formatted = NumberFormat.getIntegerInstance(Locale.US).format(rounded)
        val sign = if (amount < -0.5) "−" else ""
        return "$sign$currency$formatted"
    }

    fun formatCompactMoney(currency: String, amount: Double): String {
        val sign = if (amount < -0.5) "−" else ""
        val absVal = abs(amount)
        val text = when {
            absVal >= 1_000_000_000 -> String.format(Locale.US, "%.1fB", absVal / 1_000_000_000.0)
            absVal >= 1_000_000 -> String.format(Locale.US, "%.1fM", absVal / 1_000_000.0)
            absVal >= 1_000 -> String.format(Locale.US, "%.0fK", absVal / 1_000.0)
            else -> absVal.roundToLong().toString()
        }
        return "$sign$currency${text.removeSuffix(".0")}"
    }

    fun todayIsoDate(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd", Locale.US)
        return sdf.format(Calendar.getInstance().time)
    }

    fun formatMonthYear(isoDate: String): String? {
        if (isoDate.length < 7) return null
        return try {
            val parts = isoDate.split("-")
            val year = parts[0].toInt()
            val month = parts[1].toInt() - 1
            val cal = Calendar.getInstance().apply {
                set(Calendar.YEAR, year)
                set(Calendar.MONTH, month)
                set(Calendar.DAY_OF_MONTH, 1)
            }
            SimpleDateFormat("MMM yyyy", Locale.US).format(cal.time)
        } catch (_: Exception) {
            null
        }
    }

    fun projectMany(
        items: List<ProjectionItemInput>,
        monthlyContribution: Double,
        newSavingsRate: Double,
        years: Int,
        rateShift: Double,
    ): ProjectionResult {
        val safeYears = years.coerceIn(1, 60)
        val balances = items.map { it.value }.toMutableList()
        val monthlyRates = items.map { max(0.0, it.rate + rateShift) / 1200.0 }
        val newMonthlyRate = max(0.0, newSavingsRate + rateShift) / 1200.0
        var newBalance = 0.0

        fun totalBalance(): Double = balances.sum() + newBalance

        val points = mutableListOf(totalBalance())
        val totalMonths = safeYears * 12
        for (month in 1..totalMonths) {
            for (i in balances.indices) {
                balances[i] = balances[i] * (1.0 + monthlyRates[i])
            }
            newBalance = newBalance * (1.0 + newMonthlyRate) + max(0.0, monthlyContribution)
            if (month % 12 == 0) {
                points.add(totalBalance())
            }
        }
        val startSum = items.sumOf { it.value }
        return ProjectionResult(
            annualPoints = points,
            finalBalance = totalBalance(),
            totalPutIn = startSum + max(0.0, monthlyContribution) * 12.0 * safeYears,
            partBalances = balances.toList(),
            newSavingsBalance = newBalance,
        )
    }

    fun planInfo(
        plan: SavingsPlan,
        now: Calendar = Calendar.getInstance(),
    ): PlanProgressInfo {
        val r = max(0.0, plan.rate) / 1200.0
        val saved = max(0.0, plan.saved)
        val target = max(0.0, plan.target)
        val monthly = max(0.0, plan.monthly)

        val nowYear = now.get(Calendar.YEAR)
        val nowMonth = now.get(Calendar.MONTH)

        var targetYear = nowYear
        var targetMonth = nowMonth
        var hasValidDate = false
        val dateStr = plan.targetDate
        if (!dateStr.isNullOrBlank()) {
            try {
                val parts = dateStr.split("-")
                targetYear = parts[0].toInt()
                targetMonth = parts[1].toInt() - 1
                hasValidDate = true
            } catch (_: Exception) {
                hasValidDate = false
            }
        }

        val monthsRemaining = if (hasValidDate) {
            max(0, (targetYear - nowYear) * 12 + (targetMonth - nowMonth))
        } else {
            0
        }

        val grow = (1.0 + r).pow(monthsRemaining)
        val need = target - saved * grow
        val pmt = when {
            need <= 0.0 -> 0.0
            monthsRemaining == 0 -> need
            r > 0.0 -> need * r / (grow - 1.0)
            else -> need / monthsRemaining
        }

        var b = saved
        var m = 0
        while (b < target && m < 1200 && (monthly > 0.0 || r > 0.0)) {
            b = b * (1.0 + r) + monthly
            m++
        }

        val estCal = (now.clone() as Calendar).apply {
            set(Calendar.DAY_OF_MONTH, 1)
            add(Calendar.MONTH, m)
        }
        val estLabel = SimpleDateFormat("MMM yyyy", Locale.US).format(estCal.time)
        val targetLabel = if (hasValidDate && dateStr != null) formatMonthYear(dateStr) else null

        return PlanProgressInfo(
            monthsRemaining = monthsRemaining,
            requiredMonthlyPayment = pmt,
            monthsToReach = m,
            canReach = b >= target,
            isDone = saved >= target && target > 0.0,
            estimatedCompletionLabel = estLabel,
            targetDateLabel = targetLabel,
        )
    }

    fun progressFraction(saved: Double, target: Double): Float {
        if (target <= 0.0) return 0f
        return min(1f, max(0f, (saved / target).toFloat()))
    }
}
