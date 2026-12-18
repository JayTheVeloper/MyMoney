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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.Flag
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.example.data.FinanceMath
import com.example.data.SavingsPlan
import com.example.ui.components.DatePickerField
import com.example.ui.components.SectionCard
import com.example.ui.theme.LocalFinanceColors
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

@Composable
fun PlansScreen(
    currency: String,
    plans: List<SavingsPlan>,
    onAddPlan: (
        name: String,
        target: Double,
        targetDate: String?,
        saved: Double,
        monthly: Double,
        rate: Double,
    ) -> Unit,
    onUpdatePlan: (planId: String, saved: Double, monthly: Double, rate: Double) -> Unit,
    onDeletePlan: (planId: String) -> Unit,
    modifier: Modifier = Modifier,
) {
    var nameInput by remember { mutableStateOf("") }
    var targetInput by remember { mutableStateOf("") }
    var dateInput by remember { mutableStateOf("") }
    var savedInput by remember { mutableStateOf("") }
    var monthlyInput by remember { mutableStateOf("") }
    var rateInput by remember { mutableStateOf("3") }
    var formError by remember { mutableStateOf<String?>(null) }

    LazyColumn(
        modifier = modifier,
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            SectionCard(title = "New savings plan") {
                OutlinedTextField(
                    value = nameInput,
                    onValueChange = {
                        nameInput = it
                        formError = null
                    },
                    label = { Text("Goal") },
                    placeholder = { Text("e.g. Emergency fund") },
                    singleLine = true,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("plan_name_input"),
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedTextField(
                        value = targetInput,
                        onValueChange = {
                            targetInput = it
                            formError = null
                        },
                        label = { Text("Target amount") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("plan_target_input"),
                    )
                    DatePickerField(
                        label = "Target date",
                        value = dateInput,
                        onValueChange = { dateInput = it },
                        allowClear = true,
                        modifier = Modifier.weight(1f),
                        testTag = "plan_date_input",
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    OutlinedTextField(
                        value = savedInput,
                        onValueChange = { savedInput = it },
                        label = { Text("Saved so far") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("plan_saved_input"),
                    )
                    OutlinedTextField(
                        value = monthlyInput,
                        onValueChange = { monthlyInput = it },
                        label = { Text("Per month") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("plan_monthly_input"),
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
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                        singleLine = true,
                        modifier = Modifier
                            .weight(1f)
                            .testTag("plan_rate_input"),
                    )
                    Button(
                        onClick = {
                            val cleanName = nameInput.trim()
                            val targetAmt = targetInput.toDoubleOrNull() ?: 0.0
                            if (cleanName.isEmpty()) {
                                formError = "Enter a goal name."
                                return@Button
                            }
                            if (targetAmt <= 0.0) {
                                formError = "Enter a target amount greater than zero."
                                return@Button
                            }
                            val savedAmt = savedInput.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
                            val monthlyAmt = monthlyInput.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
                            val rateAmt = rateInput.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
                            onAddPlan(
                                cleanName,
                                targetAmt,
                                dateInput.trim().takeIf { it.isNotEmpty() },
                                savedAmt,
                                monthlyAmt,
                                rateAmt,
                            )
                            nameInput = ""
                            targetInput = ""
                            dateInput = ""
                            savedInput = ""
                            monthlyInput = ""
                            formError = null
                        },
                        modifier = Modifier
                            .height(52.dp)
                            .testTag("add_plan_button"),
                    ) {
                        Icon(Icons.Filled.Add, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Add plan")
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

        if (plans.isEmpty()) {
            item {
                SectionCard {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        modifier = Modifier.padding(vertical = 8.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Flag,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(28.dp),
                        )
                        Text(
                            text = "No plans yet. Name a goal, set a target and a date, and see what you need to save each month.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
        } else {
            items(plans, key = { it.id }) { plan ->
                SavingsPlanCard(
                    plan = plan,
                    currency = currency,
                    onUpdatePlan = onUpdatePlan,
                    onDeletePlan = { onDeletePlan(plan.id) },
                )
            }
        }
    }
}

@Composable
private fun SavingsPlanCard(
    plan: SavingsPlan,
    currency: String,
    onUpdatePlan: (planId: String, saved: Double, monthly: Double, rate: Double) -> Unit,
    onDeletePlan: () -> Unit,
) {
    val financeColors = LocalFinanceColors.current

    var savedText by remember(plan.id, plan.saved) { mutableStateOf(formatEditableNumber(plan.saved)) }
    var monthlyText by remember(plan.id, plan.monthly) { mutableStateOf(formatEditableNumber(plan.monthly)) }
    var rateText by remember(plan.id, plan.rate) { mutableStateOf(formatEditableNumber(plan.rate)) }

    val savedVal = savedText.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val monthlyVal = monthlyText.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0
    val rateVal = rateText.toDoubleOrNull()?.coerceAtLeast(0.0) ?: 0.0

    LaunchedEffect(savedText, monthlyText, rateText) {
        if (savedVal == plan.saved && monthlyVal == plan.monthly && rateVal == plan.rate) {
            return@LaunchedEffect
        }
        delay(600L)
        onUpdatePlan(plan.id, savedVal, monthlyVal, rateVal)
    }

    val livePlan = plan.copy(saved = savedVal, monthly = monthlyVal, rate = rateVal)
    val info = FinanceMath.planInfo(livePlan)
    val pct = FinanceMath.progressFraction(savedVal, plan.target)
    val pctInt = (pct * 100f).roundToInt()

    val onTrack = info.isDone || (info.canReach && (info.monthsToReach <= info.monthsRemaining || plan.targetDate.isNullOrBlank()))
    val trackText = when {
        info.isDone -> "Goal reached."
        info.canReach && (info.monthsToReach <= info.monthsRemaining || plan.targetDate.isNullOrBlank()) ->
            "At ${FinanceMath.formatMoney(currency, monthlyVal)} a month you’ll get there by ${info.estimatedCompletionLabel}."
        info.canReach ->
            "At ${FinanceMath.formatMoney(currency, monthlyVal)} a month you’ll reach it by ${info.estimatedCompletionLabel}, after your target date."
        else -> "At the current monthly amount this goal won’t be reached."
    }

    Card(
        shape = MaterialTheme.shapes.medium,
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = plan.name,
                        style = MaterialTheme.typography.titleMedium,
                        color = MaterialTheme.colorScheme.onSurface,
                    )
                    Text(
                        text = buildString {
                            append("${FinanceMath.formatMoney(currency, savedVal)} of ${FinanceMath.formatMoney(currency, plan.target)}")
                            if (info.targetDateLabel != null) {
                                append(" · by ${info.targetDateLabel}")
                            }
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                IconButton(
                    onClick = onDeletePlan,
                    modifier = Modifier.testTag("delete_plan_button"),
                ) {
                    Icon(
                        imageVector = Icons.Filled.DeleteOutline,
                        contentDescription = "Delete plan ${plan.name}",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }

            LinearProgressIndicator(
                progress = { pct },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(10.dp)
                    .clip(RoundedCornerShape(6.dp)),
                color = MaterialTheme.colorScheme.primary,
                trackColor = MaterialTheme.colorScheme.outlineVariant,
            )

            Text(
                text = buildString {
                    append("$pctInt% saved.")
                    if (!plan.targetDate.isNullOrBlank() && !info.isDone) {
                        append(" To hit the date, save about ${FinanceMath.formatMoney(currency, info.requiredMonthlyPayment)} a month.")
                    }
                },
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Medium,
                color = MaterialTheme.colorScheme.onSurface,
            )

            Text(
                text = trackText,
                style = MaterialTheme.typography.bodyMedium,
                color = if (onTrack) financeColors.good else financeColors.bad,
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = savedText,
                    onValueChange = { savedText = it },
                    label = { Text("Saved") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = monthlyText,
                    onValueChange = { monthlyText = it },
                    label = { Text("Per mo") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                )
                OutlinedTextField(
                    value = rateText,
                    onValueChange = { rateText = it },
                    label = { Text("Rate %") },
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    singleLine = true,
                    modifier = Modifier.weight(0.8f),
                )
            }
        }
    }
}
