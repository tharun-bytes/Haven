#include <Arduino.h>
#include <WiFi.h>
#include <WiFiUdp.h>
#include "esp_wifi.h"

const char *WIFI_SSID = "HEAVEN_CSI_AP";
const char *WIFI_PASS = "heaven1234";
const int WIFI_CHANNEL = 6;
const int UDP_PORT = 3333;

WiFiUDP udp;
uint32_t seq = 0;

void setup() {
    Serial.begin(115200);
    delay(500);

    WiFi.mode(WIFI_AP);
    WiFi.softAP(WIFI_SSID, WIFI_PASS, WIFI_CHANNEL, 0, 2);
    esp_wifi_set_bandwidth(WIFI_IF_AP, WIFI_BW_HT20);
    esp_wifi_set_ps(WIFI_PS_NONE);

    udp.begin(UDP_PORT);
    Serial.printf("HEAVEN CSI Transmitter started on Channel %d, IP: %s\n",
                  WIFI_CHANNEL, WiFi.softAPIP().toString().c_str());
}

void loop() {
    // Broadcast 50 UDP carrier packets per second (every 20 ms)
    udp.beginPacket(IPAddress(192, 168, 4, 255), UDP_PORT);
    udp.printf("HEAVEN_PING_%lu", (unsigned long)seq++);
    udp.endPacket();

    if (seq % 100 == 0) {
        Serial.printf("Sent %lu CSI carrier packets\n", (unsigned long)seq);
    }
    delay(20);
}
