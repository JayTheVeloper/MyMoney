package com.example.data

import android.content.Context
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import kotlin.math.max

class MoneyRepository(
    private val dao: MoneyDao,
) {
    constructor(context: Context) : this(MoneyDatabase.getInstance(context).moneyDao())

    private fun newId(): String = UUID.randomUUID().toString()

    fun observeSettings(): Flow<UserSettings> =
        dao.observeSettings().map { it ?: UserSettings() }

    fun observeInvestments(): Flow<List<Investment>> = dao.observeInvestments()

    fun observeTransactions(): Flow<List<MoneyTransaction>> = dao.observeTransactions()

    fun observePlans(): Flow<List<SavingsPlan>> = dao.observePlans()

    suspend fun saveSettings(
        currency: String,
        projMode: String,
        projStart: Double,
        projMonthly: Double,
        projRate: Double,
        projYears: Long,
    ): Result<Unit> = try {
        val safeCur = if (currency in CURRENCY_OPTIONS) currency else "₱"
        val safeMode = if (projMode in listOf("inv", "custom")) projMode else "custom"
        dao.upsertSettings(
            UserSettings(
                id = 1,
                currency = safeCur,
                projMode = safeMode,
                projStart = projStart.coerceAtLeast(0.0),
                projMonthly = projMonthly.coerceAtLeast(0.0),
                projRate = projRate.coerceAtLeast(0.0),
                projYears = projYears.coerceIn(1L, 60L),
            )
        )
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun addInvestment(
        name: String,
        type: String,
        invested: Double,
        value: Double,
        rate: Double?,
    ): Result<Unit> = try {
        val cleanName = name.trim().take(100)
        require(cleanName.isNotEmpty()) { "Investment name is required" }
        val cleanType = if (type in INVESTMENT_TYPES) type else "Other"
        dao.insertInvestment(
            Investment(
                id = newId(),
                name = cleanName,
                type = cleanType,
                invested = invested.coerceAtLeast(0.0),
                value = value.coerceAtLeast(0.0),
                rate = rate?.coerceAtLeast(0.0),
                createdAtMillis = System.currentTimeMillis(),
            )
        )
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun updateInvestment(
        investmentId: String,
        name: String,
        type: String,
        invested: Double,
        value: Double,
        rate: Double?,
    ): Result<Unit> = try {
        val existing = dao.getInvestmentById(investmentId)
            ?: throw IllegalStateException("Investment not found")
        val cleanName = name.trim().take(100)
        require(cleanName.isNotEmpty()) { "Investment name is required" }
        val cleanType = if (type in INVESTMENT_TYPES) type else "Other"
        dao.updateInvestment(
            existing.copy(
                name = cleanName,
                type = cleanType,
                invested = invested.coerceAtLeast(0.0),
                value = value.coerceAtLeast(0.0),
                rate = rate?.coerceAtLeast(0.0),
            )
        )
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun deleteInvestment(investmentId: String): Result<Unit> = try {
        dao.deleteInvestmentAndTransactions(investmentId)
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun recordTransaction(
        holding: Investment,
        kind: String,
        amount: Double,
        date: String,
        note: String?,
    ): Result<Unit> = try {
        require(kind == "dep" || kind == "wd") { "Invalid transaction type" }
        require(amount > 0.0) { "Amount must be greater than zero" }
        val latest = dao.getInvestmentById(holding.id) ?: holding
        if (kind == "wd") {
            require(amount <= latest.value) {
                "You can’t withdraw more than ${latest.name} is worth now."
            }
        }
        val cleanDate = if (Regex("^[0-9]{4}-[0-9]{2}-[0-9]{2}$").matches(date)) date else FinanceMath.todayIsoDate()
        val cleanNote = note?.trim()?.take(200)?.takeIf { it.isNotEmpty() }
        val delta = if (kind == "dep") amount else -amount

        val tx = MoneyTransaction(
            id = newId(),
            holdingId = latest.id,
            date = cleanDate,
            kind = kind,
            amount = amount,
            note = cleanNote,
            createdAtMillis = System.currentTimeMillis(),
        )
        val updatedHolding = latest.copy(
            invested = max(0.0, latest.invested + delta),
            value = max(0.0, latest.value + delta),
        )
        dao.recordTransactionAndUpdateHolding(tx, updatedHolding)
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun deleteTransaction(tx: MoneyTransaction): Result<Unit> = try {
        val latest = dao.getInvestmentById(tx.holdingId)
        val revertedHolding = if (latest != null) {
            val undoDelta = if (tx.kind == "dep") -tx.amount else tx.amount
            latest.copy(
                invested = max(0.0, latest.invested + undoDelta),
                value = max(0.0, latest.value + undoDelta),
            )
        } else {
            null
        }
        dao.deleteTransactionAndRevertHolding(tx.id, revertedHolding)
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun addPlan(
        name: String,
        target: Double,
        targetDate: String?,
        saved: Double,
        monthly: Double,
        rate: Double,
    ): Result<Unit> = try {
        val cleanName = name.trim().take(100)
        require(cleanName.isNotEmpty()) { "Goal name is required" }
        require(target > 0.0) { "Target amount must be greater than zero" }
        val cleanDate = targetDate?.trim()?.takeIf { Regex("^[0-9]{4}-[0-9]{2}-[0-9]{2}$").matches(it) }
        dao.insertPlan(
            SavingsPlan(
                id = newId(),
                name = cleanName,
                target = target,
                targetDate = cleanDate,
                saved = saved.coerceAtLeast(0.0),
                monthly = monthly.coerceAtLeast(0.0),
                rate = rate.coerceAtLeast(0.0),
                createdAtMillis = System.currentTimeMillis(),
            )
        )
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun updatePlan(
        planId: String,
        saved: Double,
        monthly: Double,
        rate: Double,
    ): Result<Unit> = try {
        dao.updatePlanNumbers(
            planId = planId,
            saved = saved.coerceAtLeast(0.0),
            monthly = monthly.coerceAtLeast(0.0),
            rate = rate.coerceAtLeast(0.0),
        )
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    suspend fun deletePlan(planId: String): Result<Unit> = try {
        dao.deletePlanById(planId)
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }

    fun exportBackupJson(data: MoneyDashboardData): String {
        val root = JSONObject()
        root.put("cur", data.settings.currency)
        val invArray = JSONArray()
        data.investments.forEach { inv ->
            invArray.put(JSONObject().apply {
                put("id", inv.id)
                put("name", inv.name)
                put("type", inv.type)
                put("inv", inv.invested)
                put("val", inv.value)
                put("rate", inv.rate ?: "")
            })
        }
        root.put("inv", invArray)

        val txArray = JSONArray()
        data.transactions.forEach { tx ->
            txArray.put(JSONObject().apply {
                put("id", tx.id)
                put("hid", tx.holdingId)
                put("date", tx.date)
                put("kind", tx.kind)
                put("amt", tx.amount)
                put("note", tx.note ?: "")
            })
        }
        root.put("tx", txArray)

        val plansArray = JSONArray()
        data.plans.forEach { plan ->
            plansArray.put(JSONObject().apply {
                put("name", plan.name)
                put("target", plan.target)
                put("date", plan.targetDate ?: "")
                put("saved", plan.saved)
                put("monthly", plan.monthly)
                put("rate", plan.rate)
            })
        }
        root.put("plans", plansArray)

        root.put("proj", JSONObject().apply {
            put("mode", data.settings.projMode.ifBlank { if (data.investments.isNotEmpty()) "inv" else "custom" })
            put("start", data.settings.projStart)
            put("monthly", data.settings.projMonthly)
            put("rate", data.settings.projRate)
            put("years", data.settings.projYears)
        })
        return root.toString(2)
    }

    suspend fun restoreFromBackupJson(jsonText: String): Result<Unit> = try {
        val root = JSONObject(jsonText)
        require(root.has("inv") && root.has("plans")) { "Invalid backup format" }
        val invArr = root.getJSONArray("inv")
        val plansArr = root.getJSONArray("plans")
        val txArr = root.optJSONArray("tx") ?: JSONArray()

        val cur = root.optString("cur", "₱").let { if (it in CURRENCY_OPTIONS) it else "₱" }
        val projObj = root.optJSONObject("proj")
        val projMode = projObj?.optString("mode", "")?.let {
            if (it in listOf("inv", "custom")) it else ""
        } ?: ""
        val projStart = projObj?.optDouble("start", 0.0)?.takeIf { it.isFinite() } ?: 0.0
        val projMonthly = projObj?.optDouble("monthly", 5000.0)?.takeIf { it.isFinite() } ?: 5000.0
        val projRate = projObj?.optDouble("rate", 6.0)?.takeIf { it.isFinite() } ?: 6.0
        val projYears = (projObj?.optLong("years", 20L) ?: 20L).coerceIn(1L, 60L)

        val settings = UserSettings(
            id = 1,
            currency = cur,
            projMode = projMode.ifBlank { if (invArr.length() > 0) "inv" else "custom" },
            projStart = projStart.coerceAtLeast(0.0),
            projMonthly = projMonthly.coerceAtLeast(0.0),
            projRate = projRate.coerceAtLeast(0.0),
            projYears = projYears,
        )

        val baseTime = System.currentTimeMillis()
        val idMap = mutableMapOf<String, String>()
        val investments = mutableListOf<Investment>()
        for (i in 0 until invArr.length()) {
            val obj = invArr.getJSONObject(i)
            val rawId = obj.optString("id", "").trim()
            val mappedId = rawId.ifEmpty { newId() }
            if (rawId.isNotEmpty()) idMap[rawId] = mappedId
            val name = obj.optString("name", "Investment").trim().ifEmpty { "Investment" }.take(100)
            val type = obj.optString("type", "Other").let { if (it in INVESTMENT_TYPES) it else "Other" }
            val invAmt = obj.optDouble("inv", 0.0).takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
            val valAmt = obj.optDouble("val", invAmt).takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: invAmt
            val rawRate = obj.opt("rate")
            val rateDouble = when (rawRate) {
                is Number -> rawRate.toDouble().takeIf { it.isFinite() && it >= 0.0 }
                is String -> rawRate.toDoubleOrNull()?.takeIf { it.isFinite() && it >= 0.0 }
                else -> null
            }
            investments.add(
                Investment(
                    id = mappedId,
                    name = name,
                    type = type,
                    invested = invAmt,
                    value = valAmt,
                    rate = rateDouble,
                    createdAtMillis = baseTime + i,
                )
            )
        }

        val transactions = mutableListOf<MoneyTransaction>()
        for (i in 0 until txArr.length()) {
            val obj = txArr.getJSONObject(i)
            val rawHid = obj.optString("hid", "").trim()
            val mappedHid = idMap[rawHid] ?: rawHid
            if (mappedHid.isEmpty()) continue
            val rawId = obj.optString("id", "").trim()
            val kind = obj.optString("kind", "dep").let { if (it == "wd") "wd" else "dep" }
            val amt = obj.optDouble("amt", 0.0).takeIf { it.isFinite() && it > 0.0 } ?: continue
            val date = obj.optString("date", FinanceMath.todayIsoDate()).let {
                if (Regex("^[0-9]{4}-[0-9]{2}-[0-9]{2}$").matches(it)) it else FinanceMath.todayIsoDate()
            }
            val note = obj.optString("note", "").trim().take(200).takeIf { it.isNotEmpty() }
            transactions.add(
                MoneyTransaction(
                    id = rawId.ifEmpty { newId() },
                    holdingId = mappedHid,
                    date = date,
                    kind = kind,
                    amount = amt,
                    note = note,
                    createdAtMillis = baseTime + i,
                )
            )
        }

        val plans = mutableListOf<SavingsPlan>()
        for (i in 0 until plansArr.length()) {
            val obj = plansArr.getJSONObject(i)
            val name = obj.optString("name", "Goal").trim().ifEmpty { "Goal" }.take(100)
            val target = obj.optDouble("target", 0.0).takeIf { it.isFinite() && it > 0.0 } ?: continue
            val date = obj.optString("date", "").trim().takeIf { Regex("^[0-9]{4}-[0-9]{2}-[0-9]{2}$").matches(it) }
            val saved = obj.optDouble("saved", 0.0).takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
            val monthly = obj.optDouble("monthly", 0.0).takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 0.0
            val rate = obj.optDouble("rate", 3.0).takeIf { it.isFinite() }?.coerceAtLeast(0.0) ?: 3.0
            plans.add(
                SavingsPlan(
                    id = newId(),
                    name = name,
                    target = target,
                    targetDate = date,
                    saved = saved,
                    monthly = monthly,
                    rate = rate,
                    createdAtMillis = baseTime + i,
                )
            )
        }

        dao.replaceAllData(settings, investments, transactions, plans)
        Result.success(Unit)
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        Result.failure(e)
    }
}
