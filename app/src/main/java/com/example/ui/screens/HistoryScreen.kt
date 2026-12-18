package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.History
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuAnchorType
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.FinanceMath
import com.example.data.Investment
import com.example.data.MoneyTransaction
import com.example.ui.components.DatePickerField
import com.example.ui.components.KpiGrid
import com.example.ui.components.KpiItem
import com.example.ui.components.KpiTone
import com.example.ui.components.MonthlyCashFlowChart
import com.example.ui.components.MonthlyFlowBucket
import com.example.ui.components.SectionCard
import com.example.ui.theme.LocalFinanceColors

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistoryScreen(
    currency: String,
    investments: List<Investment>,
    transactions: List<MoneyTransaction>,
    preselectedHoldingId: String?,
    onPreselectedConsumed: () -> Unit,
    onRecordTransaction: (
        holding: Investment,
        kind: String,
        amount: Double,
        date: String,
        note: String?,
        onSuccess: (String) -> Unit,
        onError: (String) -> Unit,
    ) -> Unit,
    onDeleteTransaction: (MoneyTransaction, Investment?) -> Unit,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current

    var selectedHoldingId by remember { mutableStateOf(investments.firstOrNull()?.id ?: "") }
    var filterHoldingId by remember { mutableStateOf("") }
    var kind by remember { mutableStateOf("dep") }
    var amountInput by remember { mutableStateOf("") }
    var dateInput by remember { mutableStateOf(FinanceMath.todayIsoDate()) }
    var noteInput by remember { mutableStateOf("") }
    var feedbackMsg by remember { mutableStateOf<Pair<Boolean, String>?>(null) }

    LaunchedEffect(investments) {
        if (selectedHoldingId.isBlank() || investments.none { it.id == selectedHoldingId }) {
            selectedHoldingId = investments.firstOrNull()?.id ?: ""
        }
        if (filterHoldingId.isNotBlank() && investments.none { it.id == filterHoldingId }) {
            filterHoldingId = ""
        }
    }

    LaunchedEffect(preselectedHoldingId) {
        if (!preselectedHoldingId.isNullOrBlank() && investments.any { it.id == preselectedHoldingId }) {
            selectedHoldingId = preselectedHoldingId
            onPreselectedConsumed()
        }
    }

    val filteredTransactions = remember(transactions, filterHoldingId) {
        transactions
            .filter { filterHoldingId.isBlank() || it.holdingId == filterHoldingId }
            .sortedByDescending { it.date }
    }

    val totalDeposited = remember(filteredTransactions) {
        filteredTransactions.filter { it.kind == "dep" }.sumOf { it.amount }
    }
    val totalWithdrawn = remember(filteredTransactions) {
        filteredTransactions.filter { it.kind == "wd" }.sumOf { it.amount }
    }

    val monthlyBuckets = remember(filteredTransactions) {
        val map = sortedMapOf<String, Pair<Double, Double>>()
        filteredTransactions.forEach { tx ->
            val monthKey = tx.date.take(7)
            if (monthKey.length == 7) {
                val cur = map[monthKey] ?: (0.0 to 0.0)
                map[monthKey] = if (tx.kind == "dep") {
                    (cur.first + tx.amount) to cur.second
                } else {
                    cur.first to (cur.second + tx.amount)
                }
            }
        }
        map.entries.toList().takeLast(24).map { (k, pair) ->
            MonthlyFlowBucket(monthKey = k, deposited = pair.first, withdrawn = pair.second)
        }
    }

    val kpis = remember(currency, totalDeposited, totalWithdrawn) {
        listOf(
            KpiItem("Deposited", FinanceMath.formatMoney(currency, totalDeposited), tone = KpiTone.GOOD),
            KpiItem(
                "Withdrawn",
                FinanceMath.formatMoney(currency, totalWithdrawn),
                tone = if (totalWithdrawn > 0.0) KpiTone.BAD else KpiTone.NEUTRAL,
            ),
            KpiItem("Net", FinanceMath.formatMoney(currency, totalDeposited - totalWithdrawn)),
        )
    }

    val holdingById = remember(investments) { investments.associateBy { it.id } }

    LazyColumn(
        modifier = modifier,
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            KpiGrid(items = kpis)
        }

        item {
            SectionCard(title = "Record a deposit or withdrawal") {
                val selectedHolding = holdingById[selectedHoldingId]
                HoldingSelectorDropdown(
                    label = "Investment",
                    investments = investments,
                    selectedId = selectedHoldingId,
                    includeAllOption = false,
                    onSelected = { selectedHoldingId = it },
                    testTag = "tx_holding_dropdown",
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    FilterChip(
                        selected = kind == "dep",
                        onClick = { kind = "dep" },
                        label = { Text("Deposit (money in)") },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("tx_kind_deposit"),
                    )
                    FilterChip(
                        selected = kind == "wd",
                        onClick = { kind = "wd" },
                        label = { Text("Withdrawal (money out)") },
                        modifier = Modifier
                            .weight(1f)
                            .testTag("tx_kind_withdraw"),
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedTextField(
                        value = amountInput,
                        onValueChange = {
                            amountInput = it
                            feedbackMsg = null
                        },
                        label = { Text("Amount") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("tx_amount_input"),
                    )
                    DatePickerField(
                        label = "Date",
                        value = dateInput,
                        onValueChange = { dateInput = it },
                        modifier = Modifier.weight(1f),
                        testTag = "tx_date_input",
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    OutlinedTextField(
                        value = noteInput,
                        onValueChange = { noteInput = it },
                        label = { Text("Note") },
                        placeholder = { Text("optional") },
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("tx_note_input"),
                    )
                    Button(
                        onClick = {
                            if (selectedHolding == null) {
                                feedbackMsg = true to "Add an investment first, then record money going in or out."
                                return@Button
                            }
                            val amt = amountInput.toDoubleOrNull() ?: 0.0
                            if (amt <= 0.0) {
                                feedbackMsg = true to "Enter an amount greater than zero."
                                return@Button
                            }
                            if (kind == "wd" && amt > selectedHolding.value) {
                                feedbackMsg = true to "You can’t withdraw more than ${selectedHolding.name} is worth now (${FinanceMath.formatMoney(currency, selectedHolding.value)})."
                                return@Button
                            }
                            onRecordTransaction(
                                selectedHolding,
                                kind,
                                amt,
                                dateInput.ifBlank { FinanceMath.todayIsoDate() },
                                noteInput.trim().takeIf { it.isNotEmpty() },
                                { msg ->
                                    amountInput = ""
                                    noteInput = ""
                                    feedbackMsg = false to msg
                                },
                                { err ->
                                    feedbackMsg = true to err
                                },
                            )
                        },
                        modifier = Modifier
                            .height(52.dp)
                            .testTag("add_tx_button"),
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Add")
                    }
                }

                feedbackMsg?.let { (isError, msg) ->
                    Text(
                        text = msg,
                        style = MaterialTheme.typography.bodySmall,
                        color = if (isError) financeColors.bad else financeColors.good,
                    )
                }
            }
        }

        item {
            SectionCard(title = "Deposits and withdrawals by month") {
                MonthlyCashFlowChart(
                    buckets = monthlyBuckets,
                    currency = currency,
                )
            }
        }

        item {
            SectionCard(title = "Entries (${filteredTransactions.size})") {
                HoldingSelectorDropdown(
                    label = "Show",
                    investments = investments,
                    selectedId = filterHoldingId,
                    includeAllOption = true,
                    onSelected = { filterHoldingId = it },
                    testTag = "tx_filter_dropdown",
                )

                if (filteredTransactions.isEmpty()) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.padding(vertical = 8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Filled.History,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(26.dp),
                        )
                        Text(
                            text = "No deposits or withdrawals yet. Record your first one above.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                } else {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        filteredTransactions.forEach { tx ->
                            val holding = holdingById[tx.holdingId]
                            TransactionRowCard(
                                tx = tx,
                                holdingName = holding?.name ?: "(deleted)",
                                currency = currency,
                                onDelete = { onDeleteTransaction(tx, holding) },
                            )
                        }
                    }
                    Text(
                        text = "Deleting an entry undoes it on that investment’s value and invested amount.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
    }
}

@Composable
private fun TransactionRowCard(
    tx: MoneyTransaction,
    holdingName: String,
    currency: String,
    onDelete: () -> Unit,
) {
    val financeColors = LocalFinanceColors.current
    val isDeposit = tx.kind == "dep"

    Card(
        shape = MaterialTheme.shapes.small,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceContainerLow),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 12.dp, top = 10.dp, bottom = 10.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = holdingName,
                        style = MaterialTheme.typography.titleSmall,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Surface(
                        color = if (isDeposit) financeColors.goodContainer else financeColors.badContainer,
                        shape = RoundedCornerShape(6.dp),
                    ) {
                        Text(
                            text = if (isDeposit) "Deposit" else "Withdrawal",
                            style = MaterialTheme.typography.labelSmall,
                            color = if (isDeposit) financeColors.onGoodContainer else financeColors.onBadContainer,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp),
                        )
                    }
                }
                Text(
                    text = buildString {
                        append(tx.date)
                        if (!tx.note.isNullOrBlank()) {
                            append(" · ")
                            append(tx.note)
                        }
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    text = (if (isDeposit) "+" else "−") + FinanceMath.formatMoney(currency, tx.amount),
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    color = if (isDeposit) financeColors.good else financeColors.bad,
                )
                IconButton(
                    onClick = onDelete,
                    modifier = Modifier.testTag("delete_tx_button"),
                ) {
                    Icon(
                        imageVector = Icons.Filled.DeleteOutline,
                        contentDescription = "Delete and undo entry",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun HoldingSelectorDropdown(
    label: String,
    investments: List<Investment>,
    selectedId: String,
    includeAllOption: Boolean,
    onSelected: (String) -> Unit,
    testTag: String,
) {
    var expanded by remember { mutableStateOf(false) }
    val displayText = when {
        includeAllOption && selectedId.isBlank() -> "All investments"
        else -> investments.firstOrNull { it.id == selectedId }?.name
            ?: if (investments.isEmpty()) "No investments yet" else investments.first().name
    }

    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { if (investments.isNotEmpty() || includeAllOption) expanded = !expanded },
        modifier = Modifier.fillMaxWidth(),
    ) {
        OutlinedTextField(
            value = displayText,
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            modifier = Modifier
                .menuAnchor(ExposedDropdownMenuAnchorType.PrimaryNotEditable)
                .fillMaxWidth()
                .testTag(testTag),
        )
        ExposedDropdownMenu(
            expanded = expanded,
            onDismissRequest = { expanded = false },
        ) {
            if (includeAllOption) {
                DropdownMenuItem(
                    text = { Text("All investments") },
                    onClick = {
                        onSelected("")
                        expanded = false
                    },
                )
            }
            investments.forEach { inv ->
                DropdownMenuItem(
                    text = { Text(inv.name) },
                    onClick = {
                        onSelected(inv.id)
                        expanded = false
                    },
                )
            }
        }
    }
}
