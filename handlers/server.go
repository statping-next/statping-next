package handlers

import (
	"crypto/tls"
	"fmt"
	"github.com/pkg/errors"
	"github.com/statping-next/statping-next/utils"
	"golang.org/x/crypto/acme/autocert"
	"net/http"
	"strings"
)

func startServer(host string) error {
	httpServer = &http.Server{
		Addr:         host,
		WriteTimeout: timeout,
		ReadTimeout:  timeout,
		IdleTimeout:  timeout,
		Handler:      router,
	}
	httpServer.SetKeepAlivesEnabled(false)
	return httpServer.ListenAndServe()
}

// letsEncryptManager requests and renews certificates from Let's Encrypt for the
// domains in LETSENCRYPT_HOST. A certificate is requested on the first HTTPS
// visit to a domain, then kept in the "certs" directory and renewed
// automatically without a restart.
func letsEncryptManager() (*autocert.Manager, error) {
	var domains []string
	for _, d := range strings.Split(utils.Params.GetString("LETSENCRYPT_HOST"), ",") {
		if d = strings.TrimSpace(d); d != "" {
			domains = append(domains, d)
		}
	}
	if len(domains) == 0 {
		return nil, errors.New("LETSENCRYPT_ENABLE is set but LETSENCRYPT_HOST is empty")
	}

	return &autocert.Manager{
		Prompt:     autocert.AcceptTOS,
		Cache:      autocert.DirCache(utils.Directory + "/certs"),
		HostPolicy: autocert.HostWhitelist(domains...),
		Email:      utils.Params.GetString("LETSENCRYPT_EMAIL"),
	}, nil
}

func startLetsEncryptServer(ip string) error {
	if utils.Params.GetBool("LETSENCRYPT_LOCAL") {
		return errors.New("LETSENCRYPT_LOCAL is no longer supported, use server.crt and server.key for a local certificate")
	}

	manager, err := letsEncryptManager()
	if err != nil {
		return err
	}

	// Port 80 answers Let's Encrypt's checks and redirects the rest to HTTPS
	log.Infoln("Starting LetsEncrypt redirect server on port 80")
	go func() {
		redirect := &http.Server{
			Addr:         fmt.Sprintf("%v:%v", ip, 80),
			Handler:      manager.HTTPHandler(nil),
			WriteTimeout: timeout,
			ReadTimeout:  timeout,
			IdleTimeout:  timeout,
		}
		log.Errorln("LetsEncrypt redirect server stopped: ", redirect.ListenAndServe())
	}()

	cfg := manager.TLSConfig()
	cfg.MinVersion = tls.VersionTLS12

	srv := &http.Server{
		Addr:         fmt.Sprintf("%v:%v", ip, 443),
		Handler:      router,
		TLSConfig:    cfg,
		WriteTimeout: timeout,
		ReadTimeout:  timeout,
		IdleTimeout:  timeout,
	}

	return srv.ListenAndServeTLS("", "")
}

func startSSLServer(ip string) error {
	cfg := &tls.Config{
		MinVersion:               tls.VersionTLS12,
		CurvePreferences:         []tls.CurveID{tls.CurveP521, tls.CurveP384, tls.CurveP256},
		PreferServerCipherSuites: true,
		CipherSuites: []uint16{
			tls.TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384,
			tls.TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384,
			tls.TLS_ECDHE_RSA_WITH_AES_256_CBC_SHA,
			tls.TLS_ECDHE_ECDSA_WITH_AES_256_CBC_SHA,
		},
	}
	srv := &http.Server{
		Addr:         fmt.Sprintf("%v:%v", ip, 443),
		Handler:      router,
		TLSConfig:    cfg,
		TLSNextProto: make(map[string]func(*http.Server, *tls.Conn, http.Handler), 0),
		WriteTimeout: timeout,
		ReadTimeout:  timeout,
		IdleTimeout:  timeout,
	}

	certFile := utils.Directory + "/server.crt"
	keyFile := utils.Directory + "/server.key"

	return srv.ListenAndServeTLS(certFile, keyFile)
}
