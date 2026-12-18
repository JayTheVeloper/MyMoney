package com.example.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.FinanceMath
import com.example.data.Investment
import com.example.ui.theme.LocalFinanceColors
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

data class DonutSlice(
    val label: String,
    val value: Double,
    val color: Color,
)

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AllocationDonutChart(
    investments: List<Investment>,
    currency: String,
    modifier: Modifier = Modifier,
) {
    val financeColors = LocalFinanceColors.current
    val slices = remember(investments, financeColors.chartPalette) {
        val grouped = linkedMapOf<String, Double>()
        investments.forEach { h ->
            if (h.value > 0.0) {
                grouped[h.type] = (grouped[h.type] ?: 0.0) + h.value
            }
        }
        grouped.entries.mapIndexed { index, entry ->
            DonutSlice(
                label = entry.key,
                value = entry.value,
                color = financeColors.chartPalette[index % financeColors.chartPalette.size],
            )
        }
    }
    val total = remember(slices) { slices.sumOf { it.value } }

    if (slices.isEmpty() || total <= 0.0) {
        EmptyChartPlaceholder("Add investments with a value above zero to see allocation.")
        return
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Box(
            modifier = Modifier.size(196.dp),
            contentAlignment = Alignment.Center,
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val strokeWidth = size.minDimension * 0.19f
                val inset = strokeWidth / 2f
                val arcSize = Size(size.width - strokeWidth, size.height - strokeWidth)
                var startAngle = -90f
                val gapDegrees = if (slices.size > 1) 2f else 0f
                slices.forEach { slice ->
                    val sweep = ((slice.value / total) * 360.0).toFloat()
                    val drawSweep = (sweep - gapDegrees).coerceAtLeast(1f)
                    drawArc(
                        color = slice.color,
                        startAngle = startAngle,
                        sweepAngle = drawSweep,
                        useCenter = false,
                        topLeft = Offset(inset, inset),
                        size = arcSize,
                        style = Stroke(width = strokeWidth, cap = StrokeCap.Butt),
                    )
                    startAngle += sweep
                }
            }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(
                    text = "Total",
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Text(
                    text = FinanceMath.formatCompactMoney(currency, total),
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
        }

        FlowRow(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            slices.forEach { slice ->
                val pct = ((slice.value / total) * 100.0).roundToInt()
                LegendDot(
                    color = slice.color,
                    label = slice.label,
                    value = "$pct% (${FinanceMath.formatMoney(currency, slice.value)})",
                )
            }
        }
    }
}

@Composable
fun InvestedVsValueChart(
    investments: List<Investment>,
    currency: String,
    modifier: Modifier = Modifier,
) {
    if (investments.isEmpty()) {
        EmptyChartPlaceholder("Add investments to compare invested principal against current value.")
        return
    }

    val financeColors = LocalFinanceColors.current
    val investedColor = financeColors.chartPalette[6]
    val valueColor = MaterialTheme.colorScheme.primary
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val labelColor = MaterialTheme.colorScheme.onSurfaceVariant
    val textMeasurer = rememberTextMeasurer()

    val shown = remember(investments) { investments.take(8) }
    val maxVal = remember(shown) {
        max(1.0, shown.maxOf { max(it.invested, it.value) })
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(220.dp),
        ) {
            val leftPad = 56.dp.toPx()
            val bottomPad = 28.dp.toPx()
            val topPad = 12.dp.toPx()
            val rightPad = 8.dp.toPx()
            val chartWidth = (size.width - leftPad - rightPad).coerceAtLeast(1f)
            val chartHeight = (size.height - topPad - bottomPad).coerceAtLeast(1f)

            drawHorizontalGrid(
                textMeasurer = textMeasurer,
                minValue = 0.0,
                maxValue = maxVal,
                currency = currency,
                leftPad = leftPad,
                topPad = topPad,
                chartWidth = chartWidth,
                chartHeight = chartHeight,
                gridColor = gridColor,
                labelColor = labelColor,
            )

            val groupWidth = chartWidth / shown.size
            val barWidth = (groupWidth * 0.28f).coerceIn(6.dp.toPx(), 24.dp.toPx())
            val innerGap = 4.dp.toPx()

            shown.forEachIndexed { idx, h ->
                val centerX = leftPad + groupWidth * (idx + 0.5f)
                val invH = ((h.invested / maxVal) * chartHeight).toFloat().coerceAtLeast(2f)
                val valH = ((h.value / maxVal) * chartHeight).toFloat().coerceAtLeast(2f)

                drawRoundRect(
                    color = investedColor,
                    topLeft = Offset(centerX - barWidth - innerGap / 2f, topPad + chartHeight - invH),
                    size = Size(barWidth, invH),
                    cornerRadius = CornerRadius(4.dp.toPx(), 4.dp.toPx()),
                )
                drawRoundRect(
                    color = valueColor,
                    topLeft = Offset(centerX + innerGap / 2f, topPad + chartHeight - valH),
                    size = Size(barWidth, valH),
                    cornerRadius = CornerRadius(4.dp.toPx(), 4.dp.toPx()),
                )

                val shortName = if (h.name.length > 8) h.name.take(7) + "…" else h.name
                val measured = textMeasurer.measure(
                    text = shortName,
                    style = TextStyle(fontSize = 10.sp, color = labelColor),
                )
                drawText(
                    textLayoutResult = measured,
                    topLeft = Offset(
                        x = (centerX - measured.size.width / 2f).coerceIn(leftPad, size.width - measured.size.width),
                        y = topPad + chartHeight + 6.dp.toPx(),
                    ),
                )
            }
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            LegendDot(color = investedColor, label = "Invested")
            LegendDot(color = valueColor, label = "Value now")
        }
    }
}

data class MonthlyFlowBucket(
    val monthKey: String,
    val deposited: Double,
    val withdrawn: Double,
)

@Composable
fun MonthlyCashFlowChart(
    buckets: List<MonthlyFlowBucket>,
    currency: String,
    modifier: Modifier = Modifier,
) {
    if (buckets.isEmpty()) {
        EmptyChartPlaceholder("Record deposits or withdrawals to view monthly cash flows.")
        return
    }

    val financeColors = LocalFinanceColors.current
    val depColor = financeColors.good
    val wdColor = financeColors.bad
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val labelColor = MaterialTheme.colorScheme.onSurfaceVariant
    val textMeasurer = rememberTextMeasurer()

    val maxAbs = remember(buckets) {
        max(1.0, buckets.maxOf { max(it.deposited, it.withdrawn) })
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(210.dp),
        ) {
            val leftPad = 56.dp.toPx()
            val bottomPad = 24.dp.toPx()
            val topPad = 12.dp.toPx()
            val rightPad = 8.dp.toPx()
            val chartWidth = (size.width - leftPad - rightPad).coerceAtLeast(1f)
            val chartHeight = (size.height - topPad - bottomPad).coerceAtLeast(1f)
            val zeroY = topPad + chartHeight / 2f
            val halfHeight = chartHeight / 2f

            // Zero, +max, -max grid lines
            listOf(maxAbs to topPad, 0.0 to zeroY, -maxAbs to topPad + chartHeight).forEach { (v, y) ->
                drawLine(
                    color = if (v == 0.0) labelColor.copy(alpha = 0.45f) else gridColor,
                    start = Offset(leftPad, y),
                    end = Offset(leftPad + chartWidth, y),
                    strokeWidth = if (v == 0.0) 1.5.dp.toPx() else 1.dp.toPx(),
                )
                val label = FinanceMath.formatCompactMoney(currency, v)
                val measured = textMeasurer.measure(
                    text = label,
                    style = TextStyle(fontSize = 10.sp, color = labelColor),
                )
                drawText(
                    textLayoutResult = measured,
                    topLeft = Offset(
                        x = (leftPad - measured.size.width - 6.dp.toPx()).coerceAtLeast(0f),
                        y = (y - measured.size.height / 2f).coerceIn(0f, size.height - measured.size.height),
                    ),
                )
            }

            val groupWidth = chartWidth / buckets.size
            val barWidth = (groupWidth * 0.56f).coerceIn(6.dp.toPx(), 28.dp.toPx())

            buckets.forEachIndexed { idx, bucket ->
                val x = leftPad + groupWidth * (idx + 0.5f) - barWidth / 2f
                if (bucket.deposited > 0.0) {
                    val h = ((bucket.deposited / maxAbs) * halfHeight).toFloat().coerceAtLeast(3f)
                    drawRoundRect(
                        color = depColor,
                        topLeft = Offset(x, zeroY - h),
                        size = Size(barWidth, h),
                        cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx()),
                    )
                }
                if (bucket.withdrawn > 0.0) {
                    val h = ((bucket.withdrawn / maxAbs) * halfHeight).toFloat().coerceAtLeast(3f)
                    drawRoundRect(
                        color = wdColor,
                        topLeft = Offset(x, zeroY),
                        size = Size(barWidth, h),
                        cornerRadius = CornerRadius(3.dp.toPx(), 3.dp.toPx()),
                    )
                }

                // Draw sparse month labels if many buckets
                val step = max(1, (buckets.size + 4) / 5)
                if (idx % step == 0 || idx == buckets.lastIndex) {
                    val label = bucket.monthKey.takeLast(5)
                    val measured = textMeasurer.measure(
                        text = label,
                        style = TextStyle(fontSize = 10.sp, color = labelColor),
                    )
                    drawText(
                        textLayoutResult = measured,
                        topLeft = Offset(
                            x = (x + barWidth / 2f - measured.size.width / 2f).coerceIn(leftPad, size.width - measured.size.width),
                            y = topPad + chartHeight + 6.dp.toPx(),
                        ),
                    )
                }
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            LegendDot(color = depColor, label = "Deposits")
            LegendDot(color = wdColor, label = "Withdrawals")
        }
    }
}

@Composable
fun ProjectionGrowthChart(
    highPoints: List<Double>,
    midPoints: List<Double>,
    lowPoints: List<Double>,
    baselinePoints: List<Double>,
    midLabel: String,
    currency: String,
    modifier: Modifier = Modifier,
) {
    if (midPoints.size < 2) {
        EmptyChartPlaceholder("Adjust years above to see your compound growth curve.")
        return
    }

    val financeColors = LocalFinanceColors.current
    val hiColor = financeColors.good
    val midColor = MaterialTheme.colorScheme.primary
    val loColor = financeColors.amber
    val baseColor = MaterialTheme.colorScheme.onSurfaceVariant
    val gridColor = MaterialTheme.colorScheme.outlineVariant
    val textMeasurer = rememberTextMeasurer()

    var selectedYearIdx by remember(midPoints.size) { mutableIntStateOf(midPoints.lastIndex) }
    val clampedIdx = selectedYearIdx.coerceIn(0, midPoints.lastIndex)

    val maxVal = remember(highPoints, midPoints, baselinePoints) {
        max(
            1.0,
            max(
                highPoints.maxOrNull() ?: 1.0,
                max(midPoints.maxOrNull() ?: 1.0, baselinePoints.maxOrNull() ?: 1.0),
            ),
        )
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        // Selected year readout pill
        Surface(
            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth(),
        ) {
            Column(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Text(
                    text = "Year $clampedIdx (drag chart to inspect)",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = "$midLabel: ${FinanceMath.formatMoney(currency, midPoints[clampedIdx])}",
                        style = MaterialTheme.typography.titleSmall,
                        color = midColor,
                    )
                    Text(
                        text = "+2%: ${FinanceMath.formatCompactMoney(currency, highPoints[clampedIdx])}",
                        style = MaterialTheme.typography.labelMedium,
                        color = hiColor,
                    )
                    Text(
                        text = "−2%: ${FinanceMath.formatCompactMoney(currency, lowPoints[clampedIdx])}",
                        style = MaterialTheme.typography.labelMedium,
                        color = loColor,
                    )
                }
            }
        }

        Canvas(
            modifier = Modifier
                .fillMaxWidth()
                .height(240.dp)
                .pointerInput(midPoints.size) {
                    detectTapGestures { offset ->
                        val leftPad = 56.dp.toPx()
                        val rightPad = 12.dp.toPx()
                        val chartW = (size.width - leftPad - rightPad).coerceAtLeast(1f)
                        val rel = ((offset.x - leftPad) / chartW).coerceIn(0f, 1f)
                        selectedYearIdx = (rel * midPoints.lastIndex).roundToInt()
                    }
                }
                .pointerInput(midPoints.size) {
                    detectHorizontalDragGestures { change, _ ->
                        change.consume()
                        val leftPad = 56.dp.toPx()
                        val rightPad = 12.dp.toPx()
                        val chartW = (size.width - leftPad - rightPad).coerceAtLeast(1f)
                        val rel = ((change.position.x - leftPad) / chartW).coerceIn(0f, 1f)
                        selectedYearIdx = (rel * midPoints.lastIndex).roundToInt()
                    }
                },
        ) {
            val leftPad = 56.dp.toPx()
            val bottomPad = 26.dp.toPx()
            val topPad = 12.dp.toPx()
            val rightPad = 12.dp.toPx()
            val chartWidth = (size.width - leftPad - rightPad).coerceAtLeast(1f)
            val chartHeight = (size.height - topPad - bottomPad).coerceAtLeast(1f)

            drawHorizontalGrid(
                textMeasurer = textMeasurer,
                minValue = 0.0,
                maxValue = maxVal,
                currency = currency,
                leftPad = leftPad,
                topPad = topPad,
                chartWidth = chartWidth,
                chartHeight = chartHeight,
                gridColor = gridColor,
                labelColor = baseColor,
            )

            // X-axis year ticks
            val count = midPoints.size
            val xStep = max(1, (count - 1) / 5)
            for (i in 0 until count step xStep) {
                val x = leftPad + (i.toFloat() / (count - 1)) * chartWidth
                val measured = textMeasurer.measure(
                    text = "${i}y",
                    style = TextStyle(fontSize = 10.sp, color = baseColor),
                )
                drawText(
                    textLayoutResult = measured,
                    topLeft = Offset(
                        x = (x - measured.size.width / 2f).coerceIn(leftPad, size.width - measured.size.width),
                        y = topPad + chartHeight + 6.dp.toPx(),
                    ),
                )
            }

            fun pointFor(index: Int, value: Double): Offset {
                val x = leftPad + (index.toFloat() / (count - 1)) * chartWidth
                val y = topPad + chartHeight - ((value / maxVal) * chartHeight).toFloat()
                return Offset(x, y)
            }

            fun drawSeries(points: List<Double>, color: Color, strokeDp: Float, dashed: Boolean = false) {
                val path = Path()
                points.forEachIndexed { idx, v ->
                    val pt = pointFor(idx, v)
                    if (idx == 0) path.moveTo(pt.x, pt.y) else path.lineTo(pt.x, pt.y)
                }
                drawPath(
                    path = path,
                    color = color,
                    style = Stroke(
                        width = strokeDp.dp.toPx(),
                        cap = StrokeCap.Round,
                        join = StrokeJoin.Round,
                        pathEffect = if (dashed) PathEffect.dashPathEffect(floatArrayOf(12f, 10f), 0f) else null,
                    ),
                )
            }

            drawSeries(baselinePoints, baseColor.copy(alpha = 0.7f), 1.6f, dashed = true)
            drawSeries(lowPoints, loColor, 2.2f)
            drawSeries(highPoints, hiColor, 2.2f)
            drawSeries(midPoints, midColor, 3.2f)

            // Active scrubber vertical line & dot
            val activeX = leftPad + (clampedIdx.toFloat() / (count - 1)) * chartWidth
            drawLine(
                color = midColor.copy(alpha = 0.35f),
                start = Offset(activeX, topPad),
                end = Offset(activeX, topPad + chartHeight),
                strokeWidth = 1.5.dp.toPx(),
            )
            val activePt = pointFor(clampedIdx, midPoints[clampedIdx])
            drawCircle(color = Color.White, radius = 5.5.dp.toPx(), center = activePt)
            drawCircle(color = midColor, radius = 4.dp.toPx(), center = activePt)
        }

        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                LegendDot(color = hiColor, label = "All rates +2 pts")
                LegendDot(color = midColor, label = midLabel)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                LegendDot(color = loColor, label = "All rates −2 pts")
                LegendDot(color = baseColor, label = "Start + new savings")
            }
        }
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawHorizontalGrid(
    textMeasurer: TextMeasurer,
    minValue: Double,
    maxValue: Double,
    currency: String,
    leftPad: Float,
    topPad: Float,
    chartWidth: Float,
    chartHeight: Float,
    gridColor: Color,
    labelColor: Color,
) {
    val steps = 4
    for (i in 0..steps) {
        val frac = i / steps.toFloat()
        val y = topPad + chartHeight * (1f - frac)
        val value = minValue + (maxValue - minValue) * frac
        drawLine(
            color = gridColor,
            start = Offset(leftPad, y),
            end = Offset(leftPad + chartWidth, y),
            strokeWidth = 1.dp.toPx(),
        )
        val label = FinanceMath.formatCompactMoney(currency, value)
        val measured = textMeasurer.measure(
            text = label,
            style = TextStyle(fontSize = 10.sp, color = labelColor),
        )
        drawText(
            textLayoutResult = measured,
            topLeft = Offset(
                x = (leftPad - measured.size.width - 6.dp.toPx()).coerceAtLeast(0f),
                y = (y - measured.size.height / 2f).coerceIn(0f, size.height - measured.size.height),
            ),
        )
    }
}

@Composable
private fun EmptyChartPlaceholder(message: String) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(140.dp)
            .padding(12.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = message,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
