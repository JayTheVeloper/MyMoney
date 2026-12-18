package com.example

import com.example.data.FinanceMath
import com.example.data.ProjectionItemInput
import com.example.data.SavingsPlan
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Calendar

class FinanceMathTest {

    @Test
    fun projectMany_compoundsMonthlyAndTracksBaseline() {
        val items = listOf(ProjectionItemInput(name = "Seed", value = 10000.0, rate = 12.0))
        val result = FinanceMath.projectMany(
            items = items,
            monthlyContribution = 1000.0,
            newSavingsRate = 12.0,
            years = 2,
            rateShift = 0.0,
        )
        assertEquals(3, result.annualPoints.size)
        assertEquals(10000.0, result.annualPoints[0], 0.01)
        assertEquals(34000.0, result.totalPutIn, 0.01)
        assertTrue(result.finalBalance > result.totalPutIn)
    }

    @Test
    fun planInfo_computesMonthlyNeededAndGoalReached() {
        val now = Calendar.getInstance().apply {
            set(Calendar.YEAR, 2026)
            set(Calendar.MONTH, Calendar.JANUARY)
            set(Calendar.DAY_OF_MONTH, 1)
        }
        val plan = SavingsPlan(
            name = "Emergency",
            target = 12000.0,
            targetDate = "2027-01-01",
            saved = 0.0,
            monthly = 1000.0,
            rate = 0.0,
        )
        val info = FinanceMath.planInfo(plan, now)
        assertEquals(12, info.monthsRemaining)
        assertEquals(1000.0, info.requiredMonthlyPayment, 0.01)
        assertTrue(info.canReach)
    }

    @Test
    fun formatMoney_handlesNegativeAndCommas() {
        assertEquals("₱12,500", FinanceMath.formatMoney("₱", 12500.4))
        assertEquals("−$500", FinanceMath.formatMoney("$", -500.0))
    }
}
