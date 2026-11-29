package handlers

import (
	"crypto/subtle"
	"github.com/statping-next/statping-next/types/core"
	"github.com/statping-next/statping-next/types/users"
	"github.com/statping-next/statping-next/utils"
	"net/http"
	"strings"
)

// hasSetupEnv checks to see if the GO_ENV is set to 'true'
// or if the Statping instance has not been setup yet
func hasSetupEnv() bool {
	if utils.Params.Get("GO_ENV") == "test" {
		return true
	}
	if core.App == nil {
		return true
	}
	if !core.App.Setup {
		return false
	}
	return false
}

// requestApiKey returns the API key sent with a request, either as the `api`
// query parameter or as an `Authorization: Bearer` header. Session JWTs that
// the frontend sends in the same header are ignored.
func requestApiKey(r *http.Request) string {
	if key := r.URL.Query().Get("api"); key != "" {
		return key
	}
	header := r.Header.Get("Authorization")
	if header == "" {
		return ""
	}
	token := strings.TrimSpace(strings.TrimPrefix(header, "Bearer "))
	if strings.Count(token, ".") == 2 {
		// JWT session token, handled by getJwtToken
		return ""
	}
	return token
}

// apiKeyAuth checks a request's API key against the global API secret and
// the per-user API keys. ok is true when the key is valid; admin is true when
// it grants full access (the global secret, or a key owned by an admin).
func apiKeyAuth(r *http.Request) (admin bool, ok bool) {
	key := requestApiKey(r)
	if key == "" {
		return false, false
	}
	if core.App != nil && core.App.ApiSecret != "" &&
		subtle.ConstantTimeCompare([]byte(key), []byte(core.App.ApiSecret)) == 1 {
		return true, true
	}
	user, err := users.AuthenticateApiKey(key)
	if err != nil {
		return false, false
	}
	return user.Admin.Bool, true
}
