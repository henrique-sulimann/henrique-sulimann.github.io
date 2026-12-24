package main

import "time"

type day struct {
	date  time.Time
	count int
}

type streak struct {
	Days  int    `json:"days"`
	Start string `json:"start"`
	End   string `json:"end"`
}

type activity struct {
	Updated string `json:"updated"`
	First   string `json:"first"`
	Total   int    `json:"total"`
	AllTime int    `json:"allTime"`
	Since   int    `json:"since"`
	Active  int    `json:"active"`
	Streak  streak `json:"streak"`
	Counts  []int  `json:"counts"`
}

func summarize(p profile, now time.Time) activity {
	a := activity{
		Updated: now.Format(time.DateOnly),
		Total:   p.total,
		AllTime: p.allTime,
		Since:   p.created.Year(),
	}
	if len(p.days) == 0 {
		return a
	}
	a.First = p.days[0].date.Format(time.DateOnly)
	run := 0
	for _, d := range p.days {
		a.Counts = append(a.Counts, d.count)
		if d.count == 0 {
			run = 0
			continue
		}
		run++
		a.Active++
		if run > a.Streak.Days {
			a.Streak = streak{
				Days:  run,
				Start: d.date.AddDate(0, 0, 1-run).Format(time.DateOnly),
				End:   d.date.Format(time.DateOnly),
			}
		}
	}
	return a
}
