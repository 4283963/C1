package main

import (
	"math"
	"math/rand"
	"time"
)

type Aircraft struct {
	ICAO24       string
	Callsign     string
	Latitude     float64
	Longitude    float64
	Altitude     float64
	Heading      float64
	Speed        float64
	VerticalRate int32
	LastUpdate   time.Time
}

type AircraftSimulator struct {
	aircrafts []*Aircraft
	rand      *rand.Rand
}

func NewAircraftSimulator() *AircraftSimulator {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))

	aircrafts := []*Aircraft{
		{
			ICAO24:       "780123",
			Callsign:     "CA1234",
			Latitude:     39.9042,
			Longitude:    116.4074,
			Altitude:     35000,
			Heading:      45,
			Speed:        450,
			VerticalRate: 0,
		},
		{
			ICAO24:       "780456",
			Callsign:     "MU5678",
			Latitude:     31.2304,
			Longitude:    121.4737,
			Altitude:     32000,
			Heading:      120,
			Speed:        420,
			VerticalRate: 500,
		},
		{
			ICAO24:       "780789",
			Callsign:     "CZ9012",
			Latitude:     23.1291,
			Longitude:    113.2644,
			Altitude:     38000,
			Heading:      270,
			Speed:        480,
			VerticalRate: -300,
		},
		{
			ICAO24:       "780ABC",
			Callsign:     "HU3456",
			Latitude:     30.5728,
			Longitude:    114.3055,
			Altitude:     28000,
			Heading:      180,
			Speed:        400,
			VerticalRate: -800,
		},
		{
			ICAO24:       "780DEF",
			Callsign:     "SC7890",
			Latitude:     34.3416,
			Longitude:    108.9398,
			Altitude:     36000,
			Heading:      30,
			Speed:        440,
			VerticalRate: 200,
		},
	}

	return &AircraftSimulator{
		aircrafts: aircrafts,
		rand:      r,
	}
}

func (s *AircraftSimulator) UpdatePositions(delta time.Duration) {
	hours := delta.Hours()

	for _, ac := range s.aircrafts {
		headingRad := ac.Heading * math.Pi / 180.0
		speedKmh := ac.Speed * 1.852

		latDelta := (speedKmh * hours * math.Cos(headingRad)) / 111.0
		lonDelta := (speedKmh * hours * math.Sin(headingRad)) / (111.0 * math.Cos(ac.Latitude*math.Pi/180.0))

		ac.Latitude += latDelta
		ac.Longitude += lonDelta

		ac.Altitude += float64(ac.VerticalRate) * delta.Seconds() / 60.0

		if ac.Altitude > 45000 {
			ac.Altitude = 45000
			ac.VerticalRate = 0
		}
		if ac.Altitude < 1000 {
			ac.Altitude = 1000
			ac.VerticalRate = 0
		}

		ac.Heading += (s.rand.Float64() - 0.5) * 0.5
		if ac.Heading >= 360 {
			ac.Heading -= 360
		}
		if ac.Heading < 0 {
			ac.Heading += 360
		}

		ac.LastUpdate = time.Now()
	}
}

func (s *AircraftSimulator) GenerateMessages() []*ADSBMessage {
	var messages []*ADSBMessage

	for _, ac := range s.aircrafts {
		identMsg := BuildIdentificationMessage(ac.ICAO24, ac.Callsign)
		messages = append(messages, identMsg)

		isEven := s.rand.Intn(2) == 0
		posMsg := BuildAirbornePositionMessage(ac.ICAO24, ac.Altitude, ac.Latitude, ac.Longitude, isEven)
		messages = append(messages, posMsg)

		velMsg := BuildVelocityMessage(ac.ICAO24, ac.Heading, ac.Speed, ac.VerticalRate)
		messages = append(messages, velMsg)
	}

	return messages
}
