package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.SwapHoriz
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuAnchorType
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.FinanceMath
import com.example.data.INVESTMENT_TYPES
import com.example.data.Investment
import com.example.data.MoneyTransaction
import com.example.ui.components.AllocationDonutChart
import com.example.ui.components.InvestedVsValueChart
import com.example.ui.components.KpiGrid
import com.example.ui.components.KpiItem
import com.example.ui.components.KpiTone
import com.example.ui.components.SectionCard
import com.example.ui.theme.LocalFinanceColors
import java.util.Locale

@Composable
fun InvestmentsScreen(
    currency: String,
    investments: List<Investment>,
    transactions: List<MoneyTransaction>,
    onAddInvestment: (name: String, type: String, invested: Double, value: Double, rate: Double?) -> Unit,
    onUpdateInvestment: (id: String, name: String, type: String, invested: Double, value: Double, rate: Double?) -> Unit,
    onDeleteInvestment: (id: String) -> Unit,
    onAddWithdrawClick: (holdingId: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val totalInvested = remember(investments) { investments.sumOf { it.invested } }
    val totalValue = remember(investments) { investments.sumOf { it.value } }
    val gain = totalValue - totalInvested
    val estInterestPerYear = remember(investments) {
        investments.sumOf { it.value * (it.rate ?: 0.0) / 100.0 }
    }

    var nameInput by remember { mutableStateOf("") }
    var typeInput by remember { mutableStateOf(INVESTMENT_TYPES.first()) }
    var investedInput by remember { mutableStateOf("") }
    var valueInput by remember { mutableStateOf("") }
    var rateInput by remember { mutableStateOf("") }
    var formError by remember { mutableStateOf<String?>(null) }

    var editingHolding by remember { mutableStateOf<Investment?>(null) }

    val kpis = remember(currency, totalInvested, totalValue, gain, estInterestPerYear) {
        val gainPct = if (totalInvested > 0.0) {
            String.format(Locale.US, "(%.1f%%)", (gain / totalInvested) * 100.0)
        } else {
            null
        }
        buildList {
            add(KpiItem("Invested", FinanceMath.formatMoney(currency, totalInvested)))
            add(KpiItem("Worth now", FinanceMath.formatMoney(currency, totalValue)))
            add(
                KpiItem(
                    label = "Gain or loss",
                    value = FinanceMath.formatMoney(currency, gain),
                    suffix = gainPct,
                    tone = if (gain >= 0.0) KpiTone.GOOD else KpiTone.BAD,
                )
            )
            if (estInterestPerYear > 0.0) {
                add(
                    KpiItem(
                        label = "Est. interest / yr",
                        value = FinanceMath.formatMoney(currency, estInterestPerYear),
                        tone = KpiTone.GOOD,
                    )
                )
            }
        }
    }

    LazyColumn(
        modifier = modifier,
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            KpiGrid(items = kpis)
        }

        item {
            SectionCard(title = "Add an investment") {
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = {
                        nameInput = it
                        formError = null
                    },
                    label = { Text("Name") },
                    placeholder = { Text("e.g. Index fund") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("investment_name_input"),
                )

                TypeDropdownField(
                    selectedType = typeInput,
                    onTypeSelected = { typeInput = it },
                    modifier = Modifier.fillMaxWidth(),
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedTextField(
                        value = investedInput,
                        onValueChange = { investedInput = it },
                        label = { Text("Invested") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("investment_invested_input"),
                    )
                    OutlinedTextField(
                        value = valueInput,
                        onValueChange = { valueInput = it },
                        label = { Text("Value now") },
                        placeholder = { Text("same as invested") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("investment_value_input"),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    OutlinedTextField(
                        value = rateInput,
                        onValueChange = { rateInput = it },
                        label = { Text("Interest (%/yr)") },
                        placeholder = { Text("optional") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("investment_rate_input"),
                    )
                    Button(
                        onClick = {
                            val cleanName = nameInput.trim()
                            if (cleanName.isEmpty()) {
                                formError = "Enter an investment name."
                                return@Button
                            }
                            val invAmt = investedInput.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
                            val valAmt = if (valueInput.isBlank()) invAmt else (valueInput.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0)
                            val rateAmt = rateInput.trim().takeIf { it.isNotEmpty() }?.toDoubleOrNull()?.coerceAtLeast(0.0)
                            onAddInvestment(cleanName, typeInput, invAmt, valAmt, rateAmt)
                            nameInput = ""
                            investedInput = ""
                            valueInput = ""
                            rateInput = ""
                            formError = null
                        },
                        modifier = Modifier
                            .height(52.dp)
                            .testTag("add_investment_button"),
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Add")
                    }
                }

                if (formError != null) {
                    Text(
                        text = formError.orEmpty(),
                        color = LocalFinanceColors.current.bad,
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
            }
        }

        item {
            SectionCard(title = "Holdings (${investments.size})") {
                if (investments.isEmpty()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.padding(vertical = 8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Filled.AccountBalanceWallet,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(28.dp),
                        )
                        Text(
                            text = "Nothing here yet. Add your first investment above.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        investments.forEach { holding ->
                            HoldingRowCard(
                                holding = holding,
                                currency = currency,
                                onEdit = { editingHolding = holding },
                                onDelete = { onDeleteInvestment(holding.id) },
                                onAddWithdraw = { onAddWithdrawClick(holding.id) },
                            )
                        }
                    }
                }
            }
        }

        item {
            SectionCard(title = "Allocation by type") {
                AllocationDonutChart(
                    investments = investments,
                    currency = currency,
                )
            }
        }

        item {
            SectionCard(title = "Invested vs. value now") {
                InvestedVsValueChart(
                    investments = investments,
                    currency = currency,
                )
            }
        }
    }

    editingHolding?.let { target ->
        EditInvestmentDialog(
            holding = target,
            onDismiss = { editingHolding = null },
            onSave = { name, type, inv, value, rate ->
                onUpdateInvestment(target.id, name, type, inv, value, rate)
                editingHolding = null
            },
        )
    }
}

@Composable
private fun HoldingRowCard(
    holding: Investment,
    currency: String,
    onEdit: () -> Unit,
    onDelete: () -> Unit,
    onAddWithdraw: () -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    val gain = holding.value - holding.invested
    val gainPct = if (holding.invested > 0.0) {
        String.format(Locale.US, " (%.1f%%)", (gain / holding.invested) * 100.0)
    } else {
        ""
    }

    Card(
        shape = MaterialTheme.shapes.small,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text(
                        text = holding.name,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Surface(
                            color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.7f),
                            shape = RoundedCornerShape(6.dp),
                        ) {
                            Text(
                                text = holding.type,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onPrimaryContainer,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                            )
                        }
                        if (holding.rate != null) {
                            Text(
                                text = "${String.format(Locale.US, "%.2f", holding.rate).trimEnd('0').trimEnd('.')}% / yr",
                                style = MaterialTheme.typography.labelMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
                Row {
                    IconButton(onClick = onEdit, modifier = Modifier.testTag("edit_holding_button")) {
                        Icon(
                            imageVector = Icons.Filled.Edit,
                            contentDescription = "Edit ${holding.name}",
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                    IconButton(onClick = onDelete, modifier = Modifier.testTag("delete_holding_button")) {
                        Icon(
                            imageVector = Icons.Filled.DeleteOutline,
                            contentDescription = "Delete ${holding.name}",
                            tint = financeColors.bad,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                MetricColumn("Invested", FinanceMath.formatMoney(currency, holding.invested))
                MetricColumn("Value now", FinanceMath.formatMoney(currency, holding.value))
                Column(horizontalAlignment = Alignment.End) {
                    Text(
                        text = "Gain",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        text = "${FinanceMath.formatMoney(currency, gain)}$gainPct",
                        style = MaterialTheme.typography.titleSmall,
                        fontWeight = FontWeight.Bold,
                        color = if (gain >= 0.0) financeColors.good else financeColors.bad,
                    )
                }
            }

            OutlinedButton(
                onClick = onAddWithdraw,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("holding_tx_button"),
            ) {
                Icon(Icons.Filled.SwapHoriz, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Add / withdraw")
            }
        }
    }
}

@Composable
private fun MetricColumn(label: String, value: String) {
    Column {
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Text(
            text = value,
            style = MaterialTheme.typography.titleSmall,
            color = MaterialTheme.colorScheme.onSurface,
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TypeDropdownField(
    selectedType: String,
    onTypeSelected: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var expanded by remember { mutableStateOf(false) }
    val options = remember(selectedType) {
        if (selectedType in INVESTMENT_TYPES) INVESTMENT_TYPES else INVESTMENT_TYPES + selectedType
    }
    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { expanded = !expanded },
        modifier = modifier,
    ) {
        OutlinedTextField(
            value = selectedType,
            onValueChange = {},
            readOnly = true,
            label = { Text("Type") },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            modifier = Modifier
                .menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable)
                .fillMaxWidth()
                .testTag("investment_type_dropdown"),
        )
        ExposedDropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
        ) {
            options.forEach { option ->
                DropdownMenuItem(
                    text = { Text(option) },
                    onClick = {
                        onTypeSelected(option)
                        expanded = false
                    },
                )
            }
        }
    }
}

@Composable
private fun EditInvestmentDialog(
    holding: Investment,
    onDismiss: () -> Unit,
    onSave: (name: String, type: String, invested: Double, value: Double, rate: Double?) -> Unit,
) {
    var name by remember(holding) { mutableStateOf(holding.name) }
    var type by remember(holding) { mutableStateOf(holding.type) }
    var invested by remember(holding) { mutableStateOf(formatEditableNumber(holding.invested)) }
    var value by remember(holding) { mutableStateOf(formatEditableNumber(holding.value)) }
    var rate by remember(holding) { mutableStateOf(holding.rate?.let { formatEditableNumber(it) } ?: "") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Edit investment") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    label = { Text("Name") },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                TypeDropdownField(
                    selectedType = type,
                    onTypeSelected = { type = it },
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = invested,
                    onValueChange = { invested = it },
                    label = { Text("Amount invested") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = value,
                    onValueChange = { value = it },
                    label = { Text("Value now") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
                OutlinedTextField(
                    value = rate,
                    onValueChange = { rate = it },
                    label = { Text("Interest (%/yr)") },
                    placeholder = { Text("optional") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        confirmButton = {
            Button(
                onClick = {
                    val cleanName = name.trim().ifEmpty { holding.name }
                    val invAmt = invested.toDoubleOrNull()?.coerceAtLeast(0.0) ?: holding.invested
                    val valAmt = value.toDoubleOrNull()?.coerceAtLeast(0.0) ?: holding.value
                    val rateAmt = rate.trim().takeIf { it.isNotEmpty() }?.toDoubleOrNull()?.coerceAtLeast(0.0)
                    onSave(cleanName, type, invAmt, valAmt, rateAmt)
                }
            ) {
                Text("Save")
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Cancel")
            }
        },
    )
}

internal fun formatEditableNumber(num: Double): String {
    return if (num % 1.0 == 0.0) num.toLong().toString() else num.toString()
}
