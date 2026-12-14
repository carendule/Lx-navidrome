package db

// Definitions for testing private methods
var (
	EmbedMigrations      = embedMigrations
	FTSTables            = ftsTables
	FTSTriggerSuffixes   = ftsTriggerSuffixes
	FTSSearchMigration   = ftsSearchMigration
	IsSchemaEmpty        = isSchemaEmpty
	ApplyMigrations      = applyMigrations
	BackupPath           = backupPath
	OptimizeDBAt         = optimizeAt
	OptimizeDBIfNeeded   = optimizeIfNeeded
	RecordAnalyzeFailure = recordAnalyzeFailure
	VerifyFTS            = verifyFTS
)
