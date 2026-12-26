#pragma once
// Suggested pins only: verify actual board/probe wiring.
// No real Wi-Fi credentials or device token in repo.
#define ONE_WIRE_PIN 4
#define I2C_SDA_PIN 21
#define I2C_SCL_PIN 22
#define ADC_ADDR_1 0x48
#define ADC_ADDR_2 0x49
#define SAMPLE_INTERVAL_MS 5000UL
#define PUSH_INTERVAL_MS 10000UL
#define HEARTBEAT_INTERVAL_MS 30000UL
#define WIFI_SSID "REPLACE_LOCAL"
#define WIFI_PASSWORD "REPLACE_LOCAL"
#define DEVICE_TOKEN "REPLACE_LOCAL"
#define TELEMETRY_URL "https://REPLACE_LOCAL"
