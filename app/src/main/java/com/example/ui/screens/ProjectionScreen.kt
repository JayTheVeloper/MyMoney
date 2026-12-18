package com.example.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.example.data.FinanceMath
import com.example.data.Investment
import com.example.data.ProjectionItemInput
import com.example.data.UserSettings
import com.example.ui.components.KpiGrid
import com.example.ui.components.KpiItem
import com.example.ui.components.KpiTone
import com.example.ui.components.ProjectionGrowthChart
import com.example.ui.components.SectionCard
import com.example.ui.theme.LocalFinanceColors
import kotlinx.coroutines.delay
import java.util.Locale

@Composable
fun ProjectionScreen(
    settings: UserSettings,
    investments: List<Investment>,
    onSaveProjectionSettings: (
        projMode: String,
        projStart: Double,
        projMonthly: Double,
        projRate: Double,
        projYears: Long,
    ) -> Unit,
    modifier: Modifier = Modifier,
) {
    val defaultMode = settings.projMode.ifBlank { if (investments.isNotEmpty()) "inv" else "custom" }
    var mode by remember(settings.projMode, investments.isEmpty()) { mutableStateOf(defaultMode) }
    var startText by remember(settings.projStart) { mutableStateOf(formatEditableNumber(settings.projStart)) }
    var monthlyText by remember(settings.projMonthly) { mutableStateOf(formatEditableNumber(settings.projMonthly)) }
    var rateText by remember(settings.projRate) { mutableStateOf(formatEditableNumber(settings.projRate)) }
    var yearsText by remember(settings.projYears) { mutableStateOf(settings.projYears.toString()) }

    val startVal = startText.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val monthlyVal = monthlyText.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val rateVal = rateText.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val yearsVal = (yearsText.toIntOrNull() ?: 20).coerceIn(1, 60)

    // Sync debounced edits to Firestore
    LaunchedEffect(mode, startText, monthlyText, rateText, yearsText) {
        if (mode == settings.projMode &&
            startVal == settings.projStart &&
            monthlyVal == settings.projMonthly &&
            rateVal == settings.projRate &&
            yearsVal.toLong() == settings.projYears
        ) {
            return@LaunchedEffect
        }
        delay(600L)
        onSaveProjectionSettings(mode, startVal, monthlyVal, rateVal, yearsVal.toLong())
    }

    val items = remember(mode, investments, startVal, rateVal) {
        if (mode == "inv") {
            investments.map { h ->
                ProjectionItemInput(
                    name = h.name,
                    value = h.value,
                    rate = h.rate ?: rateVal,
                )
            }
        } else {
            listOf(ProjectionItemInput(name = "Starting amount", value = startVal, rate = rateVal))
        }
    }

    val mid = remember(items, monthlyVal, rateVal, yearsVal) {
        FinanceMath.projectMany(items, monthlyVal, rateVal, yearsVal, rateShift = 0.0)
    }
    val high = remember(items, monthlyVal, rateVal, yearsVal) {
        FinanceMath.projectMany(items, monthlyVal, rateVal, yearsVal, rateShift = 2.0)
    }
    val low = remember(items, monthlyVal, rateVal, yearsVal) {
        FinanceMath.projectMany(items, monthlyVal, rateVal, yearsVal, rateShift = -2.0)
    }

    val startSum = remember(items) { items.sumOf { it.value } }
    val baselinePoints = remember(startSum, monthlyVal, yearsVal) {
        (0..yearsVal).map { yr -> startSum + monthlyVal * 12.0 * yr }
    }

    val currency = settings.currency
    val kpis = remember(currency, yearsVal, mid) {
        listOf(
            KpiItem(
                label = "Balance after $yearsVal ${if (yearsVal == 1) "year" else "years"}",
                value = FinanceMath.formatMoney(currency, mid.finalBalance),
            ),
            KpiItem(
                label = "Start + new savings",
                value = FinanceMath.formatMoney(currency, mid.totalPutIn),
            ),
            KpiItem(
                label = "Interest to come",
                value = FinanceMath.formatMoney(currency, mid.finalBalance - mid.totalPutIn),
                tone = KpiTone.GOOD,
            ),
        )
    }

    LazyColumn(
        modifier = modifier,
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            SectionCard(title = "What if I keep saving?") {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    FilterChip(
                        selected = mode == "inv",
                        onClick = { mode = "inv" },
                        label = { Text("My investments") },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("proj_mode_inv"),
                    )
                    FilterChip(
                        selected = mode == "custom",
                        onClick = { mode = "custom" },
                        label = { Text("Custom amount") },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("proj_mode_custom"),
                    )
                }

                if (mode == "custom") {
                    OutlinedTextField(
                        value = startText,
                        onValueChange = { startText = it },
                        label = { Text("Starting amount") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("proj_start_input"),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedTextField(
                        value = monthlyText,
                        onValueChange = { monthlyText = it },
                        label = { Text("Add each month") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("proj_monthly_input"),
                    )
                    OutlinedTextField(
                        value = rateText,
                        onValueChange = { rateText = it },
                        label = {
                            Text(if (mode == "inv") "Rate new savings (%)" else "Interest / yr (%)")
                        },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("proj_rate_input"),
                    )
                }

                OutlinedTextField(
                    value = yearsText,
                    onValueChange = { yearsText = it.filter { ch -> ch.isDigit() } },
                    label = { Text("Years (1–60)") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("proj_years_input"),
                )

                if (mode == "inv") {
                    Text(
                        text = if (investments.isNotEmpty()) {
                            "Each investment grows at its own rate. Ones with no rate, and your new monthly savings, use the rate above."
                        } else {
                            "Add investments first, or switch to a custom amount."
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        item {
            KpiGrid(items = kpis)
        }

        item {
            SectionCard(title = "Growth over time") {
                val midLabel = if (mode == "inv") {
                    "Your rates"
                } else {
                    "Your rate (${formatEditableNumber(rateVal)}%)"
                }
                ProjectionGrowthChart(
                    highPoints = high.annualPoints,
                    midPoints = mid.annualPoints,
                    lowPoints = low.annualPoints,
                    baselinePoints = baselinePoints,
                    midLabel = midLabel,
                    currency = currency,
                )
                Text(
                    text = "Interest compounds monthly. The other two lines show every rate 2 points higher and lower.",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        item {
            SectionCard(title = "Breakdown after $yearsVal yr") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    BreakdownRow(
                        name = "Where the money is",
                        rate = "Rate",
                        now = "Now",
                        future = "After ${yearsVal} yr",
                        isHeader = true,
                    )
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

                    items.forEachIndexed { idx, item ->
                        BreakdownRow(
                            name = item.name,
                            rate = "${String.format(Locale.US, "%.1f", item.rate).trimEnd('0').trimEnd('.')}%",
                            now = FinanceMath.formatMoney(currency, item.value),
                            future = FinanceMath.formatMoney(currency, mid.partBalances.getOrElse(idx) { 0.0 }),
                        )
                    }

                    if (monthlyVal > 0.0) {
                        BreakdownRow(
                            name = "New monthly savings",
                            rate = "${String.format(Locale.US, "%.1f", rateVal).trimEnd('0').trimEnd('.')}%",
                            now = FinanceMath.formatMoney(currency, 0.0),
                            future = FinanceMath.formatMoney(currency, mid.newSavingsBalance),
                        )
                    }

                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                    BreakdownRow(
                        name = "Total",
                        rate = "",
                        now = FinanceMath.formatMoney(currency, startSum),
                        future = FinanceMath.formatMoney(currency, mid.finalBalance),
                        isTotal = true,
                    )
                }
            }
        }
    }
}

@Composable
private fun BreakdownRow(
    name: String,
    rate: String,
    now: String,
    future: String,
    isHeader: Boolean = false,
    isTotal: Boolean = false,
) {
    val style = when {
        isHeader -> MaterialTheme.typography.labelMedium
        isTotal -> MaterialTheme.typography.titleSmall
        else -> MaterialTheme.typography.bodyMedium
    }
    val color = if (isHeader) {
        MaterialTheme.colorScheme.onSurfaceVariant
    } else {
        MaterialTheme.colorScheme.onSurface
    }
    val weight = if (isTotal) FontWeight.Bold else FontWeight.Normal

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 2.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text = name,
            style = style,
            fontWeight = weight,
            color = color,
            modifier = Modifier.weight(1.4f),
        )
        Text(
            text = rate,
            style = style,
            fontWeight = weight,
            color = color,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(0.6f),
        )
        Text(
            text = now,
            style = style,
            fontWeight = weight,
            color = color,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(1f),
        )
        Text(
            text = future,
            style = style,
            fontWeight = weight,
            color = if (isTotal) LocalFinanceColors.current.good else color,
            textAlign = TextAlign.End,
            modifier = Modifier.weight(1.1f),
        )
    }
}
