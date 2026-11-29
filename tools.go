//go:build tools

// This file is never compiled. It records modules that are only imported by
// the `go generate` scripts (which use the `ignore` build tag), so that
// `go mod tidy` keeps them in go.mod.
package statping_ng

import (
	_ "github.com/aws/aws-sdk-go/service/translate"
	_ "github.com/gomarkdown/markdown"
	_ "github.com/tdewolff/minify/v2"
)
