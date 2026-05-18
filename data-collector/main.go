package main

import (
	"log"
	"net"
	"os"
	"strconv"
	"time"
)

type Config struct {
	UDPHost          string
	UDPPort          int
	BroadcastInterval time.Duration
}

func loadConfig() *Config {
	host := getEnv("UDP_HOST", "localhost")
	port, _ := strconv.Atoi(getEnv("UDP_PORT", "30001"))
	interval, _ := strconv.Atoi(getEnv("BROADCAST_INTERVAL", "1000"))

	return &Config{
		UDPHost:          host,
		UDPPort:          port,
		BroadcastInterval: time.Duration(interval) * time.Millisecond,
	}
}

func getEnv(key, defaultValue string) string {
	if value, exists := os.LookupEnv(key); exists {
		return value
	}
	return defaultValue
}

func main() {
	config := loadConfig()

	log.Printf("ADS-B Data Collector starting...")
	log.Printf("UDP target: %s:%d", config.UDPHost, config.UDPPort)
	log.Printf("Broadcast interval: %v", config.BroadcastInterval)

	addr := &net.UDPAddr{
		IP:   net.ParseIP(config.UDPHost),
		Port: config.UDPPort,
	}

	conn, err := net.DialUDP("udp", nil, addr)
	if err != nil {
		log.Fatalf("Failed to create UDP connection: %v", err)
	}
	defer conn.Close()

	simulator := NewAircraftSimulator()

	ticker := time.NewTicker(config.BroadcastInterval)
	defer ticker.Stop()

	for range ticker.C {
		messages := simulator.GenerateMessages()

		for _, msg := range messages {
			_, err := conn.Write(msg.Bytes())
			if err != nil {
				log.Printf("Failed to send UDP message: %v", err)
			} else {
				log.Printf("Sent: ICAO=%s Type=%d Raw=%x", msg.ICAO24, msg.DownlinkFormat, msg.Bytes())
			}
		}

		simulator.UpdatePositions(config.BroadcastInterval)
	}
}
