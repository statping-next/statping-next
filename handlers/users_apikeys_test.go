package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/statping-next/statping-next/types/groups"
	"github.com/statping-next/statping-next/types/null"
	"github.com/statping-next/statping-next/types/services"
	"github.com/statping-next/statping-next/types/users"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

type keyReq struct {
	method, url, body, bearer, session string
}

func doKeyRequest(t *testing.T, k keyReq) (int, string) {
	req, err := http.NewRequest(k.method, k.url, strings.NewReader(k.body))
	require.Nil(t, err)
	if k.bearer != "" {
		req.Header.Set("Authorization", "Bearer "+k.bearer)
	}
	if k.session != "" {
		req.AddCookie(&http.Cookie{Name: cookieName, Value: k.session})
	}
	rr := httptest.NewRecorder()
	Router().ServeHTTP(rr, req)
	return rr.Result().StatusCode, rr.Body.String()
}

func sessionFor(u *users.User) string {
	_, token := setJwtToken(u, httptest.NewRecorder())
	return token
}

func TestUserApiKeys(t *testing.T) {
	require.Nil(t, UnsetTestENV(t))
	defer SetTestENV(t)

	admin := &users.User{Username: "keys_admin", Password: "password123", Email: "ka@example.com", Admin: null.NewNullBool(true)}
	require.Nil(t, admin.Create())
	defer admin.Delete()
	plain := &users.User{Username: "keys_user", Password: "password123", Email: "ku@example.com", Admin: null.NewNullBool(false)}
	require.Nil(t, plain.Create())
	defer plain.Delete()

	Router() // sets jwtKey
	adminSession := sessionFor(admin)
	userSession := sessionFor(plain)

	adminKey, err := users.CreateApiKey(admin.Id, "admin script", nil)
	require.Nil(t, err)
	userKey, err := users.CreateApiKey(plain.Id, "user script", nil)
	require.Nil(t, err)

	t.Run("admin key grants admin routes via query and bearer", func(t *testing.T) {
		code, _ := doKeyRequest(t, keyReq{method: "GET", url: "/api/users?api=" + adminKey.Key})
		assert.Equal(t, 200, code)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/api/users", bearer: adminKey.Key})
		assert.Equal(t, 200, code)
	})

	t.Run("non-admin key is read-only", func(t *testing.T) {
		code, _ := doKeyRequest(t, keyReq{method: "GET", url: "/api/users?api=" + userKey.Key})
		assert.Equal(t, 401, code)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/metrics", bearer: userKey.Key})
		assert.Equal(t, 200, code)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/metrics", bearer: "sp_nonsense"})
		assert.Equal(t, 401, code)
	})

	t.Run("API keys see private services and groups", func(t *testing.T) {
		svc := &services.Service{Name: "keys_private_service", Domain: "https://example.com", Type: "http",
			Method: "GET", ExpectedStatus: 200, Interval: 30, Timeout: 10, Public: null.NewNullBool(false)}
		require.Nil(t, svc.Create())
		defer svc.Delete()
		grp := &groups.Group{Name: "keys_private_group", Public: null.NewNullBool(false)}
		require.Nil(t, grp.Create())
		defer grp.Delete()

		soon := time.Now().Add(2 * time.Second)
		expiredKey, err := users.CreateApiKey(plain.Id, "expiring", &soon)
		require.Nil(t, err)
		time.Sleep(2500 * time.Millisecond)

		for _, url := range []string{"/api/services", "/api/groups"} {
			name := "keys_private_service"
			if url == "/api/groups" {
				name = "keys_private_group"
			}
			for _, k := range []string{userKey.Key, adminKey.Key} {
				code, body := doKeyRequest(t, keyReq{method: "GET", url: url, bearer: k})
				require.Equal(t, 200, code)
				assert.Contains(t, body, name, url)
			}
			for _, k := range []string{"", "sp_nonsense", expiredKey.Key} {
				code, body := doKeyRequest(t, keyReq{method: "GET", url: url, bearer: k})
				if code == 200 {
					assert.NotContains(t, body, name, url+" with key "+k)
				}
			}
		}
	})

	t.Run("me/keys requires a session, not an API key", func(t *testing.T) {
		code, _ := doKeyRequest(t, keyReq{method: "GET", url: "/api/me/keys"})
		assert.Equal(t, 401, code)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/api/me/keys?api=" + adminKey.Key})
		assert.Equal(t, 401, code)
		code, _ = doKeyRequest(t, keyReq{method: "POST", url: "/api/me/keys", bearer: adminKey.Key, body: `{"name":"sneaky"}`})
		assert.Equal(t, 401, code)
	})

	t.Run("user manages own keys", func(t *testing.T) {
		code, body := doKeyRequest(t, keyReq{method: "GET", url: "/api/me/keys", session: userSession})
		require.Equal(t, 200, code)
		assert.Contains(t, body, "user script")
		assert.NotContains(t, body, "admin script")
		assert.NotContains(t, body, userKey.Key)
		assert.NotContains(t, body, "key_hash")

		expires := time.Now().Add(48 * time.Hour).UTC().Format(time.RFC3339)
		code, body = doKeyRequest(t, keyReq{method: "POST", url: "/api/me/keys", session: userSession,
			body: fmt.Sprintf(`{"name":"rotated","expires_at":"%s"}`, expires)})
		require.Equal(t, 200, code)
		var created struct {
			Output users.ApiKey `json:"output"`
		}
		require.Nil(t, json.Unmarshal([]byte(body), &created))
		assert.True(t, strings.HasPrefix(created.Output.Key, users.ApiKeyPrefix))
		require.NotNil(t, created.Output.ExpiresAt)

		// the new key works, and listing never shows it again
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/metrics", bearer: created.Output.Key})
		assert.Equal(t, 200, code)
		_, body = doKeyRequest(t, keyReq{method: "GET", url: "/api/me/keys", session: userSession})
		assert.NotContains(t, body, created.Output.Key)

		// rename + remove expiry
		url := fmt.Sprintf("/api/me/keys/%d", created.Output.Id)
		code, body = doKeyRequest(t, keyReq{method: "POST", url: url, session: userSession, body: `{"name":"renamed","expires_at":null}`})
		require.Equal(t, 200, code, body)
		assert.Contains(t, body, `"name":"renamed"`)
		assert.Contains(t, body, `"expires_at":null`)

		// past expiry is refused
		past := time.Now().Add(-time.Hour).UTC().Format(time.RFC3339)
		_, body = doKeyRequest(t, keyReq{method: "POST", url: url, session: userSession, body: fmt.Sprintf(`{"name":"x","expires_at":"%s"}`, past)})
		assert.Contains(t, body, "must be in the future")

		// cannot touch another user's key
		code, _ = doKeyRequest(t, keyReq{method: "DELETE", url: fmt.Sprintf("/api/me/keys/%d", adminKey.Id), session: userSession})
		assert.Equal(t, 404, code)

		// revoke
		code, _ = doKeyRequest(t, keyReq{method: "DELETE", url: url, session: userSession})
		assert.Equal(t, 200, code)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/metrics", bearer: created.Output.Key})
		assert.Equal(t, 401, code)
	})

	t.Run("admin manages other users' keys", func(t *testing.T) {
		base := fmt.Sprintf("/api/users/%d/keys", plain.Id)
		code, _ := doKeyRequest(t, keyReq{method: "GET", url: base, session: userSession})
		assert.Equal(t, 401, code)
		code, body := doKeyRequest(t, keyReq{method: "GET", url: base, session: adminSession})
		require.Equal(t, 200, code)
		assert.Contains(t, body, "user script")

		code, _ = doKeyRequest(t, keyReq{method: "DELETE", url: fmt.Sprintf("%s/%d", base, userKey.Id), session: adminSession})
		assert.Equal(t, 200, code)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/metrics", bearer: userKey.Key})
		assert.Equal(t, 401, code)
	})

	t.Run("expired key is rejected", func(t *testing.T) {
		soon := time.Now().Add(2 * time.Second)
		k, err := users.CreateApiKey(admin.Id, "short lived", &soon)
		require.Nil(t, err)
		code, _ := doKeyRequest(t, keyReq{method: "GET", url: "/api/users", bearer: k.Key})
		assert.Equal(t, 200, code)
		time.Sleep(2500 * time.Millisecond)
		code, _ = doKeyRequest(t, keyReq{method: "GET", url: "/api/users", bearer: k.Key})
		assert.Equal(t, 401, code)
	})

	t.Run("me returns the session user", func(t *testing.T) {
		code, body := doKeyRequest(t, keyReq{method: "GET", url: "/api/me", session: userSession})
		require.Equal(t, 200, code)
		assert.Contains(t, body, `"username":"keys_user"`)
		assert.NotContains(t, body, "password123")
	})
}
