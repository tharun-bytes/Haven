#include <stdio.h>
#include "esp_log.h"
#include "nvs_flash.h"
#include "wifi_station.h"
#include "csi_collector.h"

static const char *TAG = "heaven_main";

void app_main(void)
{
    ESP_LOGI(TAG, "================================================");
    ESP_LOGI(TAG, "  HEAVEN: ESP32 Wi-Fi CSI Hardware Firmware     ");
    ESP_LOGI(TAG, "  Elderly Safety Monitoring Prototype           ");
    ESP_LOGI(TAG, "================================================");

    // Initialize NVS
    esp_err_t ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);

    // Initialize Wi-Fi Station
    ESP_LOGI(TAG, "Connecting to Wi-Fi Access Point...");
    wifi_init_station("HEAVEN_CSI_AP", "elderly_safety");

    // Initialize CSI Collector Hook
    ESP_LOGI(TAG, "Arming CSI hardware collection...");
    ESP_ERROR_CHECK(csi_collector_init());

    ESP_LOGI(TAG, "Firmware active. Streaming CSI records over serial UART.");
}
