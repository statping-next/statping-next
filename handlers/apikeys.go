package handlers

import (
	"net/http"
	"time"

	"github.com/gorilla/mux"
	"github.com/statping-next/statping-next/types/errors"
	"github.com/statping-next/statping-next/types/users"
	"github.com/statping-next/statping-next/utils"
)

// apiKeyRequest is the body accepted when creating or updating an API key.
// A null or missing expires_at means the key never expires.
type apiKeyRequest struct {
	Name      string     `json:"name"`
	ExpiresAt *time.Time `json:"expires_at"`
}

// sessionUser is middleware for routes where a logged-in user manages their
// own account. It only accepts a browser session (JWT), not an API key, so a
// leaked key cannot be used to mint or extend other keys.
func sessionUser(handler func(w http.ResponseWriter, r *http.Request, user *users.User)) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		claim, err := getJwtToken(r)
		if err != nil || claim.Username == "" {
			sendUnauthorizedJson(w, r)
			return
		}
		user, err := users.FindByUsername(claim.Username)
		if err != nil || user.Id == 0 {
			sendUnauthorizedJson(w, r)
			return
		}
		handler(w, r, user)
	})
}

// adminUserKeys is middleware for the admin routes that manage another
// user's keys: it loads the user named by {id} in the URL.
func adminUserKeys(handler func(w http.ResponseWriter, r *http.Request, user *users.User)) http.Handler {
	return authenticated(func(w http.ResponseWriter, r *http.Request) {
		user, _, err := findUser(r)
		if err != nil {
			sendErrorJson(err, w, r)
			return
		}
		handler(w, r, user)
	}, false)
}

func findUserApiKey(r *http.Request, user *users.User) (*users.ApiKey, error) {
	vars := mux.Vars(r)
	if utils.NotNumber(vars["key_id"]) {
		return nil, errors.NotNumber
	}
	keyId := utils.ToInt(vars["key_id"])
	key, err := users.FindApiKeyForUser(user.Id, keyId)
	if err != nil {
		return nil, errors.Missing(&users.ApiKey{}, keyId)
	}
	return key, nil
}

func apiListKeysHandler(w http.ResponseWriter, r *http.Request, user *users.User) {
	keys, err := users.ApiKeysForUser(user.Id)
	if err != nil {
		sendErrorJson(err, w, r)
		return
	}
	returnJson(keys, w, r)
}

func apiCreateKeyHandler(w http.ResponseWriter, r *http.Request, user *users.User) {
	var req apiKeyRequest
	if err := DecodeJSON(r, &req); err != nil {
		sendErrorJson(err, w, r)
		return
	}
	key, err := users.CreateApiKey(user.Id, req.Name, req.ExpiresAt)
	if err != nil {
		sendErrorJson(err, w, r)
		return
	}
	log.Infof("API key #%d (%s) created for user %s", key.Id, key.Name, user.Username)
	sendJsonAction(key, "create", w, r)
}

func apiUpdateKeyHandler(w http.ResponseWriter, r *http.Request, user *users.User) {
	key, err := findUserApiKey(r, user)
	if err != nil {
		sendErrorJson(err, w, r)
		return
	}
	var req apiKeyRequest
	if err := DecodeJSON(r, &req); err != nil {
		sendErrorJson(err, w, r)
		return
	}
	if err := key.Update(req.Name, req.ExpiresAt); err != nil {
		sendErrorJson(err, w, r)
		return
	}
	sendJsonAction(key, "update", w, r)
}

func apiDeleteKeyHandler(w http.ResponseWriter, r *http.Request, user *users.User) {
	key, err := findUserApiKey(r, user)
	if err != nil {
		sendErrorJson(err, w, r)
		return
	}
	if err := key.Delete(); err != nil {
		sendErrorJson(err, w, r)
		return
	}
	log.Infof("API key #%d (%s) of user %s revoked", key.Id, key.Name, user.Username)
	sendJsonAction(key, "delete", w, r)
}

// apiMeHandler returns the logged-in user's own account details.
func apiMeHandler(w http.ResponseWriter, r *http.Request, user *users.User) {
	user.Password = ""
	returnJson(user, w, r)
}
