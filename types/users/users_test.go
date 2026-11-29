package users

import (
	"github.com/statping-next/statping-next/database"
	"github.com/statping-next/statping-next/types/null"
	"github.com/statping-next/statping-next/utils"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"strings"
	"testing"
	"time"
)

var example = &User{
	Username: "example_user",
	Email:    "Description here",
	Password: "password123",
	Admin:    null.NewNullBool(true),
}

func TestInit(t *testing.T) {
	err := utils.InitLogs()
	require.Nil(t, err)
	db, err := database.OpenTester()
	require.Nil(t, err)
	db.CreateTable(&User{})
	db.CreateTable(&ApiKey{})
	db.Create(&example)
	SetDB(db)
}

func TestFind(t *testing.T) {
	item, err := Find(1)
	require.Nil(t, err)
	assert.Equal(t, "example_user", item.Username)
	assert.NotEqual(t, "password123", item.Password)
	assert.True(t, item.Admin.Bool)
}

func TestFindByUsername(t *testing.T) {
	item, err := FindByUsername("example_user")
	require.Nil(t, err)
	assert.Equal(t, "example_user", item.Username)
	assert.NotEqual(t, "password123", item.Password)
	assert.True(t, item.Admin.Bool)
}

func TestAll(t *testing.T) {
	items := All()
	assert.Len(t, items, 1)
}

func TestCreate(t *testing.T) {
	example := &User{
		Username: "exampleuser2",
		Password: "password12345",
		Email:    "info@yahoo.com",
	}
	err := example.Create()
	require.Nil(t, err)
	assert.NotZero(t, example.Id)
	assert.Equal(t, "exampleuser2", example.Username)
	assert.NotEqual(t, "password12345", example.Password)
	assert.NotZero(t, example.CreatedAt)
}

func TestAuthUser(t *testing.T) {
	t.SkipNow()
	u, ok := AuthUser("exampleuser2", utils.HashPassword("password12345"))
	require.True(t, ok)
	assert.Equal(t, "exampleuser2", u.Username)

	u, ok = AuthUser("exampleuser2", "wrongpass")
	assert.False(t, ok)
	assert.Nil(t, u)
}

func TestUpdate(t *testing.T) {
	item, err := Find(1)
	require.Nil(t, err)
	item.Username = "updated_user"
	err = item.Update()
	require.Nil(t, err)
	assert.Equal(t, "updated_user", item.Username)
}

func TestApiKeys(t *testing.T) {
	// create, authenticate, and only ever store the hash
	k, err := CreateApiKey(1, "  ci runner  ", nil)
	require.Nil(t, err)
	assert.True(t, strings.HasPrefix(k.Key, ApiKeyPrefix))
	assert.Equal(t, "ci runner", k.Name)
	assert.Equal(t, k.Key[:10], k.Prefix)
	assert.Equal(t, HashApiKey(k.Key), k.KeyHash)
	assert.NotContains(t, k.KeyHash, k.Key)

	u, err := AuthenticateApiKey(k.Key)
	require.Nil(t, err)
	assert.EqualValues(t, 1, u.Id)

	stored, err := FindApiKeyForUser(1, k.Id)
	require.Nil(t, err)
	assert.Empty(t, stored.Key)
	assert.NotNil(t, stored.LastUsedAt)

	_, err = AuthenticateApiKey(k.Key + "x")
	assert.NotNil(t, err)
	_, err = AuthenticateApiKey("")
	assert.NotNil(t, err)

	// a key cannot be found through another user
	_, err = FindApiKeyForUser(2, k.Id)
	assert.NotNil(t, err)

	// validation
	_, err = CreateApiKey(1, "", nil)
	assert.NotNil(t, err)
	past := time.Now().Add(-time.Hour)
	_, err = CreateApiKey(1, "old", &past)
	assert.NotNil(t, err)

	// update name + expiry, then clear expiry
	future := time.Now().Add(24 * time.Hour)
	require.Nil(t, stored.Update("renamed", &future))
	stored, err = FindApiKeyForUser(1, k.Id)
	require.Nil(t, err)
	assert.Equal(t, "renamed", stored.Name)
	require.NotNil(t, stored.ExpiresAt)
	require.Nil(t, stored.Update("renamed", nil))
	stored, err = FindApiKeyForUser(1, k.Id)
	require.Nil(t, err)
	assert.Nil(t, stored.ExpiresAt)
	assert.NotNil(t, stored.Update("renamed", &past))

	// expired keys are rejected
	require.Nil(t, keysDb.Model(&ApiKey{}).Where("id = ?", k.Id).UpdateColumn("expires_at", past).Error())
	_, err = AuthenticateApiKey(k.Key)
	assert.NotNil(t, err)

	// an expired key can be renamed while keeping its (past) expiry
	stored, err = FindApiKeyForUser(1, k.Id)
	require.Nil(t, err)
	require.Nil(t, stored.Update("renamed again", stored.ExpiresAt))

	// multiple keys per user
	k2, err := CreateApiKey(1, "second", &future)
	require.Nil(t, err)
	keys, err := ApiKeysForUser(1)
	require.Nil(t, err)
	assert.Len(t, keys, 2)
	assert.Equal(t, k2.Id, keys[0].Id)

	// legacy import is hashed and idempotent
	require.Nil(t, ImportLegacyApiKey(keysDb, 2, "legacy-plain-key"))
	require.Nil(t, ImportLegacyApiKey(keysDb, 2, "legacy-plain-key"))
	keys, err = ApiKeysForUser(2)
	require.Nil(t, err)
	require.Len(t, keys, 1)
	assert.Equal(t, LegacyApiKeyName, keys[0].Name)
	assert.Nil(t, keys[0].ExpiresAt)
	u, err = AuthenticateApiKey("legacy-plain-key")
	require.Nil(t, err)
	assert.EqualValues(t, 2, u.Id)

	// revoke
	require.Nil(t, k2.Delete())
	_, err = AuthenticateApiKey(k2.Key)
	assert.NotNil(t, err)
}

func TestDelete(t *testing.T) {
	all := All()
	assert.Len(t, all, 2)

	_, err := CreateApiKey(1, "to be revoked", nil)
	require.Nil(t, err)

	item, err := Find(1)
	require.Nil(t, err)

	err = item.Delete()
	require.Nil(t, err)

	all = All()
	assert.Len(t, all, 1)

	keys, err := ApiKeysForUser(1)
	require.Nil(t, err)
	assert.Len(t, keys, 0)
}

func TestSamples(t *testing.T) {
	require.Nil(t, Samples())
	assert.Len(t, All(), 3)
}

func TestClose(t *testing.T) {
	assert.Nil(t, db.Close())
}
