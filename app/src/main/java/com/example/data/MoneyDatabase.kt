package com.example.data

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.Transaction
import androidx.room.Update
import kotlinx.coroutines.flow.Flow

@Dao
interface MoneyDao {
    @Query("SELECT * FROM user_settings WHERE id = 1")
    fun observeSettings(): Flow<UserSettings?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSettings(settings: UserSettings)

    @Query("SELECT * FROM investments ORDER BY createdAtMillis ASC")
    fun observeInvestments(): Flow<List<Investment>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertInvestment(investment: Investment)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertInvestments(investments: List<Investment>)

    @Update
    suspend fun updateInvestment(investment: Investment)

    @Query("SELECT * FROM investments WHERE id = :id LIMIT 1")
    suspend fun getInvestmentById(id: String): Investment?

    @Query("DELETE FROM investments WHERE id = :id")
    suspend fun deleteInvestmentById(id: String)

    @Query("DELETE FROM investments")
    suspend fun deleteAllInvestments()

    @Query("SELECT * FROM transactions ORDER BY date DESC, createdAtMillis DESC")
    fun observeTransactions(): Flow<List<MoneyTransaction>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTransaction(tx: MoneyTransaction)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertTransactions(txs: List<MoneyTransaction>)

    @Query("DELETE FROM transactions WHERE id = :id")
    suspend fun deleteTransactionById(id: String)

    @Query("DELETE FROM transactions WHERE holdingId = :holdingId")
    suspend fun deleteTransactionsForHolding(holdingId: String)

    @Query("DELETE FROM transactions")
    suspend fun deleteAllTransactions()

    @Query("SELECT * FROM plans ORDER BY createdAtMillis ASC")
    fun observePlans(): Flow<List<SavingsPlan>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPlan(plan: SavingsPlan)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertPlans(plans: List<SavingsPlan>)

    @Query("UPDATE plans SET saved = :saved, monthly = :monthly, rate = :rate WHERE id = :planId")
    suspend fun updatePlanNumbers(planId: String, saved: Double, monthly: Double, rate: Double)

    @Query("DELETE FROM plans WHERE id = :id")
    suspend fun deletePlanById(id: String)

    @Query("DELETE FROM plans")
    suspend fun deleteAllPlans()

    @Transaction
    suspend fun deleteInvestmentAndTransactions(investmentId: String) {
        deleteTransactionsForHolding(investmentId)
        deleteInvestmentById(investmentId)
    }

    @Transaction
    suspend fun recordTransactionAndUpdateHolding(
        tx: MoneyTransaction,
        updatedHolding: Investment,
    ) {
        insertTransaction(tx)
        updateInvestment(updatedHolding)
    }

    @Transaction
    suspend fun deleteTransactionAndRevertHolding(
        txId: String,
        revertedHolding: Investment?,
    ) {
        deleteTransactionById(txId)
        if (revertedHolding != null) {
            updateInvestment(revertedHolding)
        }
    }

    @Transaction
    suspend fun replaceAllData(
        settings: UserSettings,
        investments: List<Investment>,
        transactions: List<MoneyTransaction>,
        plans: List<SavingsPlan>,
    ) {
        deleteAllTransactions()
        deleteAllInvestments()
        deleteAllPlans()
        upsertSettings(settings)
        if (investments.isNotEmpty()) insertInvestments(investments)
        if (transactions.isNotEmpty()) insertTransactions(transactions)
        if (plans.isNotEmpty()) insertPlans(plans)
    }
}

@Database(
    entities = [
        UserSettings::class,
        Investment::class,
        MoneyTransaction::class,
        SavingsPlan::class,
    ],
    version = 1,
    exportSchema = false,
)
abstract class MoneyDatabase : RoomDatabase() {
    abstract fun moneyDao(): MoneyDao

    companion object {
        @Volatile
        private var instance: MoneyDatabase? = null

        fun getInstance(context: Context): MoneyDatabase {
            return instance ?: synchronized(this) {
                instance ?: Room.databaseBuilder(
                    context.applicationContext,
                    MoneyDatabase::class.java,
                    "mymoney_offline.db",
                ).build().also { instance = it }
            }
        }
    }
}
