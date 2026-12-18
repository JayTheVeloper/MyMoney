package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

@Immutable
data class FinanceColors(
    val good: Color,
    val goodContainer: Color,
    val onGoodContainer: Color,
    val bad: Color,
    val badContainer: Color,
    val onBadContainer: Color,
    val amber: Color,
    val chartPalette: List<Color>,
    val divider: Color,
)

val LocalFinanceColors = staticCompositionLocalOf {
    FinanceColors(
        good = LightGood,
        goodContainer = LightGoodContainer,
        onGoodContainer = LightOnGoodContainer,
        bad = LightBad,
        badContainer = LightBadContainer,
        onBadContainer = LightOnBadContainer,
        amber = LightAmber,
        chartPalette = ChartSeriesLight,
        divider = LightLine,
    )
}

private val LightColorScheme = lightColorScheme(
    primary = LightAccent,
    onPrimary = Color.White,
    primaryContainer = LightAccentContainer,
    onPrimaryContainer = LightOnAccentContainer,
    secondary = LightGood,
    onSecondary = Color.White,
    secondaryContainer = LightGoodContainer,
    onSecondaryContainer = LightOnGoodContainer,
    tertiary = LightAmber,
    onTertiary = Color.White,
    background = LightBg,
    onBackground = LightInk,
    surface = LightCard,
    onSurface = LightInk,
    surfaceVariant = LightSurfaceVariant,
    onSurfaceVariant = LightMute,
    surfaceContainerLowest = LightCard,
    surfaceContainerLow = Color(0xFFF8FAFC),
    surfaceContainer = LightCard,
    surfaceContainerHigh = Color(0xFFF1F4F8),
    surfaceContainerHighest = LightSurfaceVariant,
    outline = LightOutline,
    outlineVariant = LightLine,
    error = LightBad,
    onError = Color.White,
    errorContainer = LightBadContainer,
    onErrorContainer = LightOnBadContainer,
)

private val DarkColorScheme = darkColorScheme(
    primary = DarkAccent,
    onPrimary = Color(0xFF0B1218),
    primaryContainer = DarkAccentContainer,
    onPrimaryContainer = DarkOnAccentContainer,
    secondary = DarkGood,
    onSecondary = Color(0xFF07261B),
    secondaryContainer = DarkGoodContainer,
    onSecondaryContainer = DarkOnGoodContainer,
    tertiary = DarkAmber,
    onTertiary = Color(0xFF1F1605),
    background = DarkBg,
    onBackground = DarkInk,
    surface = DarkCard,
    onSurface = DarkInk,
    surfaceVariant = DarkSurfaceVariant,
    onSurfaceVariant = DarkMute,
    surfaceContainerLowest = Color(0xFF0B1015),
    surfaceContainerLow = Color(0xFF141D26),
    surfaceContainer = DarkCard,
    surfaceContainerHigh = Color(0xFF1F2B38),
    surfaceContainerHighest = DarkSurfaceVariant,
    outline = DarkOutline,
    outlineVariant = DarkLine,
    error = DarkBad,
    onError = Color(0xFF2B0B06),
    errorContainer = DarkBadContainer,
    onErrorContainer = DarkOnBadContainer,
)

private val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(10.dp),
    medium = RoundedCornerShape(14.dp),
    large = RoundedCornerShape(18.dp),
    extraLarge = RoundedCornerShape(24.dp),
)

@Composable
fun MyMoneyTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val financeColors = if (darkTheme) {
        FinanceColors(
            good = DarkGood,
            goodContainer = DarkGoodContainer,
            onGoodContainer = DarkOnGoodContainer,
            bad = DarkBad,
            badContainer = DarkBadContainer,
            onBadContainer = DarkOnBadContainer,
            amber = DarkAmber,
            chartPalette = ChartSeriesDark,
            divider = DarkLine,
        )
    } else {
        FinanceColors(
            good = LightGood,
            goodContainer = LightGoodContainer,
            onGoodContainer = LightOnGoodContainer,
            bad = LightBad,
            badContainer = LightBadContainer,
            onBadContainer = LightOnBadContainer,
            amber = LightAmber,
            chartPalette = ChartSeriesLight,
            divider = LightLine,
        )
    }

    CompositionLocalProvider(LocalFinanceColors provides financeColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            shapes = AppShapes,
            content = content,
        )
    }
}
