package handlers

import (
	"net/http/httptest"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"github.com/statping-next/statping-next/types/null"
	"github.com/statping-next/statping-next/types/users"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestJwtTokens(t *testing.T) {
	oldKey := jwtKey
	jwtKey = []byte("test-key")
	defer func() { jwtKey = oldKey }()

	sign := func(method jwt.SigningMethod, key interface{}, expires time.Time) string {
		token, err := jwt.NewWithClaims(method, jwt.MapClaims{
			"username": "admin", "admin": true, "scopes": "admin", "exp": expires.Unix(),
		}).SignedString(key)
		require.Nil(t, err)
		return token
	}
	later := time.Now().Add(time.Hour)

	t.Run("round trip", func(t *testing.T) {
		user := &users.User{Username: "bob", Scopes: "user", Admin: null.NewNullBool(false)}
		_, token := setJwtToken(user, httptest.NewRecorder())
		claim, err := parseToken(token)
		require.Nil(t, err)
		assert.Equal(t, "bob", claim.Username)
		assert.Equal(t, "user", claim.Scopes)
		assert.False(t, claim.Admin)
	})

	t.Run("accepts valid", func(t *testing.T) {
		claim, err := parseToken(sign(jwt.SigningMethodHS256, jwtKey, later))
		require.Nil(t, err)
		assert.True(t, claim.Admin)
	})

	rejected := map[string]string{
		"expired":         sign(jwt.SigningMethodHS256, jwtKey, time.Now().Add(-time.Minute)),
		"wrong key":       sign(jwt.SigningMethodHS256, []byte("other"), later),
		"wrong algorithm": sign(jwt.SigningMethodHS512, jwtKey, later),
		"unsigned":        sign(jwt.SigningMethodNone, jwt.UnsafeAllowNoneSignatureType, later),
		"garbage":         "not-a-token",
	}
	for name, token := range rejected {
		t.Run("rejects "+name, func(t *testing.T) {
			claim, err := parseToken(token)
			assert.NotNil(t, err)
			assert.False(t, claim.Admin)
		})
	}
}
