#ifndef WIFI_STATION_H
#define WIFI_STATION_H

#include "esp_err.h"

#define HEAVEN_WIFI_SSID CONFIG_HEAVEN_WIFI_SSID
#define HEAVEN_WIFI_PASS CONFIG_HEAVEN_WIFI_PASS

esp_err_t wifi_init_station(const char* ssid, const char* password);
bool wifi_is_connected(void);

#endif // WIFI_STATION_H
