package main

import (
	"archive/zip"
	"bytes"
	_ "embed"
	"errors"
	"io"
	"net"
	"net/http"
	"time"
)

const localAddress = "127.0.0.1:47841"
const localURL = "http://" + localAddress + "/"
const healthPath = "_quietmap_ready"

//go:embed quietmap-assets.zip
var assets []byte

func startQuietMap() (<-chan error, error) {
	bundle, err := zip.NewReader(bytes.NewReader(assets), int64(len(assets)))
	if err != nil {
		return nil, err
	}
	listener, err := net.Listen("tcp4", localAddress)
	if err != nil {
		client := &http.Client{Timeout: time.Second}
		response, probeErr := client.Get(localURL + healthPath)
		if probeErr != nil {
			return nil, err
		}
		defer response.Body.Close()
		body, readErr := io.ReadAll(io.LimitReader(response.Body, 64))
		if readErr != nil || response.StatusCode != 200 || string(body) != "QuietMap Desktop 0.2" {
			return nil, errors.New("port is occupied")
		}
		return nil, nil
	}
	files := http.FileServer(http.FS(bundle))
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != localAddress {
			http.NotFound(w, r)
			return
		}
		if r.URL.Path == "/"+healthPath {
			io.WriteString(w, "QuietMap Desktop 0.2")
			return
		}
		w.Header().Set("Cache-Control", "no-cache")
		if len(r.URL.Path) >= 4 && r.URL.Path[len(r.URL.Path)-4:] == ".mjs" {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
		}
		files.ServeHTTP(w, r)
	})
	server := &http.Server{Handler: handler, ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second}
	done := make(chan error, 1)
	go func() { done <- server.Serve(listener) }()
	return done, nil
}
