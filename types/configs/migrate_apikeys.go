package configs

import (
	"github.com/pkg/errors"
	"github.com/statping-next/statping-next/types/users"
)

// legacyUserColumns are the columns of the users table once the old api_key
// column is removed. Used to rebuild the table on SQLite.
const legacyUserColumns = "id, username, password, email, scopes, administrator, created_at, updated_at"

// migrateLegacyUserApiKeys moves each user's old single plain-text api_key
// into the user_api_keys table (hashed, named "Legacy key", no expiry), then
// drops the users.api_key column. It runs on every start but only does work
// while that column still exists, and each step is safe to repeat if an
// earlier run was interrupted.
func (d *DbConfig) migrateLegacyUserApiKeys() error {
	if !d.Db.GormDB().Dialect().HasColumn("users", "api_key") {
		return nil
	}
	log.Infoln("Migrating legacy user API keys to hashed per-user keys...")

	type legacyKey struct {
		Id     int64
		ApiKey string
	}
	var legacy []legacyKey
	if err := d.Db.Raw("SELECT id, api_key FROM users WHERE api_key IS NOT NULL AND api_key <> ''").Scan(&legacy).Error(); err != nil {
		return errors.Wrap(err, "reading legacy keys")
	}
	for _, l := range legacy {
		if err := users.ImportLegacyApiKey(d.Db, l.Id, l.ApiKey); err != nil {
			return errors.Wrapf(err, "importing legacy key of user #%d", l.Id)
		}
	}
	log.Infof("Migrated %d legacy user API key(s)", len(legacy))

	switch d.Db.DbType() {
	case "mysql", "postgres":
		if err := d.Db.Exec("ALTER TABLE users DROP COLUMN api_key").Error(); err != nil {
			return errors.Wrap(err, "dropping users.api_key")
		}
	default:
		// The bundled SQLite predates ALTER TABLE ... DROP COLUMN, so
		// rebuild the table without the column instead.
		if err := d.rebuildSqliteUsersTable(); err != nil {
			return errors.Wrap(err, "rebuilding users table")
		}
	}
	log.Infoln("Removed legacy users.api_key column")
	return nil
}

func (d *DbConfig) rebuildSqliteUsersTable() error {
	tx := d.Db.Begin()
	steps := []func() error{
		func() error { return tx.Exec("DROP TABLE IF EXISTS users_legacy_apikey").Error() },
		func() error { return tx.Exec("ALTER TABLE users RENAME TO users_legacy_apikey").Error() },
		func() error { return tx.CreateTable(&users.User{}).Error() },
		func() error {
			return tx.Exec("INSERT INTO users (" + legacyUserColumns + ") SELECT " + legacyUserColumns + " FROM users_legacy_apikey").Error()
		},
		func() error { return tx.Exec("DROP TABLE users_legacy_apikey").Error() },
	}
	for _, step := range steps {
		if err := step(); err != nil {
			tx.Rollback()
			return err
		}
	}
	return tx.Commit().Error()
}
