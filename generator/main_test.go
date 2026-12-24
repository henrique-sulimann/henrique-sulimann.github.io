package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func sample(counts ...int) profile {
	start := time.Date(2026, 1, 4, 0, 0, 0, 0, time.UTC)
	p := profile{created: time.Date(2016, 4, 26, 0, 0, 0, 0, time.UTC), allTime: 7035}
	for i, n := range counts {
		p.days = append(p.days, day{start.AddDate(0, 0, i), n})
		p.total += n
	}
	return p
}

func TestSummarizeFindsTheLongestStreak(t *testing.T) {
	a := summarize(sample(0, 1, 0, 0, 0, 2, 3, 4, 5, 0, 1, 0), time.Date(2026, 2, 1, 6, 0, 0, 0, time.UTC))
	if a.Total != 16 || a.Active != 6 || a.Since != 2016 || a.AllTime != 7035 {
		t.Fatalf("got %+v", a)
	}
	if want := (streak{4, "2026-01-09", "2026-01-12"}); a.Streak != want {
		t.Fatalf("got streak %+v, want %+v", a.Streak, want)
	}
	if a.First != "2026-01-04" || a.Updated != "2026-02-01" || len(a.Counts) != 12 {
		t.Fatalf("got first=%s updated=%s days=%d", a.First, a.Updated, len(a.Counts))
	}
}

func TestSummarizeKeepsTheFirstOfEqualStreaks(t *testing.T) {
	a := summarize(sample(1, 1, 0, 1, 1), time.Now())
	if want := (streak{2, "2026-01-04", "2026-01-05"}); a.Streak != want {
		t.Fatalf("got streak %+v, want %+v", a.Streak, want)
	}
}

func TestSummarizeWithoutDays(t *testing.T) {
	if a := summarize(profile{}, time.Now()); a.First != "" || a.Active != 0 {
		t.Fatalf("got %+v", a)
	}
}

func serve(t *testing.T, status int, first, years string) string {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		if r.Header.Get("Authorization") != "Bearer token" {
			t.Errorf("got Authorization %q", r.Header.Get("Authorization"))
		}
		w.WriteHeader(status)
		if strings.Contains(string(body), "contributionYears") {
			_, _ = io.WriteString(w, first)
			return
		}
		_, _ = io.WriteString(w, years)
	}))
	t.Cleanup(srv.Close)
	return srv.URL
}

func TestFetchReadsDaysAndAllTime(t *testing.T) {
	url := serve(t, http.StatusOK,
		`{"data":{"user":{"createdAt":"2016-04-26T04:54:00Z","contributionsCollection":{"contributionYears":[2026,2025],"contributionCalendar":{"totalContributions":5,"weeks":[{"contributionDays":[{"contributionCount":2,"date":"2026-01-04"}]},{"contributionDays":[{"contributionCount":3,"date":"2026-01-11"}]}]}}}}}`,
		`{"data":{"user":{"y2026":{"contributionCalendar":{"totalContributions":5}},"y2025":{"contributionCalendar":{"totalContributions":7}}}}}`)
	p, err := fetch(context.Background(), url, "token", "someone")
	if err != nil {
		t.Fatal(err)
	}
	if p.total != 5 || p.allTime != 12 || len(p.days) != 2 || p.days[1].count != 3 {
		t.Fatalf("got %+v", p)
	}
}

func TestFetchFailsInsteadOfReturningEmptyData(t *testing.T) {
	cases := map[string]struct {
		status int
		body   string
		want   string
	}{
		"zero contributions": {http.StatusOK, `{"data":{"user":{"createdAt":"2016-04-26T04:54:00Z","contributionsCollection":{"contributionCalendar":{"totalContributions":0}}}}}`, "zero contributions"},
		"graphql error":      {http.StatusOK, `{"errors":[{"message":"bad login"}]}`, "bad login"},
		"http error":         {http.StatusUnauthorized, `{}`, "401"},
	}
	for name, c := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := fetch(context.Background(), serve(t, c.status, c.body, `{}`), "token", "someone")
			if err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("got %v, want an error containing %q", err, c.want)
			}
		})
	}
}

func TestSavedDataIsConsistent(t *testing.T) {
	body, err := os.ReadFile("../data/activity.json")
	if err != nil {
		t.Fatal(err)
	}
	var a activity
	if err := json.Unmarshal(body, &a); err != nil {
		t.Fatal(err)
	}
	sum, active := 0, 0
	for _, n := range a.Counts {
		sum += n
		if n > 0 {
			active++
		}
	}
	if sum != a.Total || active != a.Active {
		t.Fatalf("total %d and active %d do not match the days: %d and %d", a.Total, a.Active, sum, active)
	}
	first, err := time.Parse(time.DateOnly, a.First)
	if err != nil {
		t.Fatal(err)
	}
	if first.Weekday() != time.Sunday {
		t.Fatalf("the first day is a %s, and the page expects a Sunday", first.Weekday())
	}
}
