package configs

import (
	"testing"

	"github.com/statping-next/statping-next/database"
	"github.com/statping-next/statping-next/types/users"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestMigrateLegacyUserApiKeys(t *testing.T) {
	db, err := database.OpenTester()
	require.Nil(t, err)
	defer db.Close()
	d := &DbConfig{Db: db}

	// a users table as created by older versions, with the api_key column
	require.Nil(t, db.Exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, username varchar(100) UNIQUE, password varchar(255), email varchar(100), api_key varchar(255), scopes varchar(255), administrator bool, created_at datetime, updated_at datetime)`).Error())
	require.Nil(t, db.Exec(`INSERT INTO users (username, password, email, api_key, scopes, administrator) VALUES ('admin', 'hash1', 'a@example.com', 'oldkey-admin', '', 1), ('bob', 'hash2', 'b@example.com', 'oldkey-bob', 'readonly', 0), ('nokey', 'hash3', 'c@example.com', '', '', 0)`).Error())
	require.Nil(t, db.AutoMigrate(&users.User{}, &users.ApiKey{}).Error())
	users.SetDB(db)

	require.Nil(t, d.migrateLegacyUserApiKeys())

	// column is gone, users and their other data survived
	assert.False(t, db.GormDB().Dialect().HasColumn("users", "api_key"))
	all := users.All()
	require.Len(t, all, 3)
	bob, err := users.FindByUsername("bob")
	require.Nil(t, err)
	assert.Equal(t, "hash2", bob.Password)
	assert.Equal(t, "readonly", bob.Scopes)

	// old keys still authenticate as the right user, stored hashed
	u, err := users.AuthenticateApiKey("oldkey-bob")
	require.Nil(t, err)
	assert.Equal(t, bob.Id, u.Id)
	keys, err := users.ApiKeysForUser(bob.Id)
	require.Nil(t, err)
	require.Len(t, keys, 1)
	assert.Equal(t, users.LegacyApiKeyName, keys[0].Name)
	assert.Equal(t, users.HashApiKey("oldkey-bob"), keys[0].KeyHash)
	assert.Nil(t, keys[0].ExpiresAt)

	nokey, err := users.FindByUsername("nokey")
	require.Nil(t, err)
	keys, err = users.ApiKeysForUser(nokey.Id)
	require.Nil(t, err)
	assert.Len(t, keys, 0)

	// running again is a no-op
	require.Nil(t, d.migrateLegacyUserApiKeys())
	var count int64
	require.Nil(t, db.Model(&users.ApiKey{}).Count(&count).Error())
	assert.EqualValues(t, 2, count)
}
