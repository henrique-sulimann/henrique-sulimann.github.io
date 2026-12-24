package main

import (
	"context"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"os"
	"time"
)

func main() {
	login := flag.String("login", os.Getenv("GITHUB_REPOSITORY_OWNER"), "GitHub login to read")
	out := flag.String("out", "../data/activity.json", "file to write")
	flag.Parse()
	if err := run(*login, os.Getenv("GITHUB_TOKEN"), *out); err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func run(login, token, out string) error {
	if login == "" || token == "" {
		return errors.New("set -login (or GITHUB_REPOSITORY_OWNER) and GITHUB_TOKEN")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	p, err := fetch(ctx, endpoint, token, login)
	if err != nil {
		return err
	}
	body, err := json.Marshal(summarize(p, time.Now().UTC()))
	if err != nil {
		return err
	}
	return os.WriteFile(out, append(body, '\n'), 0o644)
}
