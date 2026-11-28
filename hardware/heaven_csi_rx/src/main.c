#include <stdio.h>
#include <string.h>
#include <math.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_system.h"
#include "esp_wifi.h"
#include "esp_event.h"
#include "esp_log.h"
#include "nvs_flash.h"
#include "lwip/sockets.h"

#define WIFI_SSID      "HEAVEN_CSI_AP"
#define WIFI_PASS      "heaven1234"
#define AP_IP          "192.168.4.1"
#define UDP_PORT       3333

static const char *TAG = "CSI_RX";
static bool is_connected = false;

static void wifi_csi_rx_cb(void *ctx, wifi_csi_info_t *info) {
    if (!info || !info->buf || info->len == 0) return;

    const wifi_pkt_rx_ctrl_t *rx_ctrl = &info->rx_ctrl;
    int8_t *csi_buf = info->buf;

    // Classic ESP32 hardware quirk: first 4 bytes (first word) are invalid
    int start_idx = info->first_word_invalid ? 4 : 0;

    // Compute mean amplitude across subcarriers for quick visual verification
    float sum_amp = 0.0f;
    int count = 0;
    for (int i = start_idx; i + 1 < info->len; i += 2) {
        float imag = (float)csi_buf[i];
        float real = (float)csi_buf[i + 1];
        sum_amp += sqrtf(real * real + imag * imag);
        count++;
    }
    float mean_amp = (count > 0) ? (sum_amp / count) : 0.0f;

    // Print structured CSV line: CSI_DATA,rssi,channel,len,mean_amp,[raw I/Q array]
    printf("CSI_DATA,%d,%d,%d,%.2f,\"[", 
           rx_ctrl->rssi, rx_ctrl->channel, info->len, mean_amp);
    for (int i = 0; i < info->len; i++) {
        printf("%d%s", csi_buf[i], (i < info->len - 1) ? "," : "");
    }
    printf("]\"\n");
}

static void csi_init(void) {
    wifi_csi_config_t csi_config = {
        .lltf_en           = true,
        .htltf_en          = true,
        .stbc_htltf2_en    = true,
        .ltf_merge_en      = true,
        .channel_filter_en = true,
        .manu_scale        = false,
        .shift             = false,
    };
    ESP_ERROR_CHECK(esp_wifi_set_csi_config(&csi_config));
    ESP_ERROR_CHECK(esp_wifi_set_csi_rx_cb(wifi_csi_rx_cb, NULL));
    ESP_ERROR_CHECK(esp_wifi_set_csi(true));
    ESP_LOGI(TAG, "Hardware Wi-Fi CSI capture ENABLED!");
}

static void event_handler(void *arg, esp_event_base_t event_base,
                          int32_t event_id, void *event_data) {
    if (event_base == WIFI_EVENT && event_id == WIFI_EVENT_STA_START) {
        esp_wifi_connect();
    } else if (event_base == WIFI_EVENT && event_id == WIFI_EVENT_STA_DISCONNECTED) {
        is_connected = false;
        ESP_LOGW(TAG, "Disconnected from AP, retrying...");
        esp_wifi_connect();
    } else if (event_base == IP_EVENT && event_id == IP_EVENT_STA_GOT_IP) {
        is_connected = true;
        ESP_LOGI(TAG, "Connected to HEAVEN_CSI_AP! Enabling CSI...");
        csi_init();
    }
}

static void udp_keepalive_task(void *pvParameters) {
    struct sockaddr_in dest_addr;
    dest_addr.sin_addr.s_addr = inet_addr(AP_IP);
    dest_addr.sin_family = AF_INET;
    dest_addr.sin_port = htons(UDP_PORT);

    int sock = socket(AF_INET, SOCK_DGRAM, IPPROTO_IP);
    const char *msg = "RX_ACTIVE";

    while (1) {
        if (is_connected) {
            sendto(sock, msg, strlen(msg), 0, (struct sockaddr *)&dest_addr, sizeof(dest_addr));
        }
        vTaskDelay(pdMS_TO_TICKS(20)); // Trigger steady 50 Hz ACK/traffic exchange
    }
}

void app_main(void) {
    esp_err_t ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);

    ESP_ERROR_CHECK(esp_netif_init());
    ESP_ERROR_CHECK(esp_event_loop_create_default());
    esp_netif_create_default_wifi_sta();

    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();
    ESP_ERROR_CHECK(esp_wifi_init(&cfg));

    ESP_ERROR_CHECK(esp_event_handler_instance_register(WIFI_EVENT, ESP_EVENT_ANY_ID, &event_handler, NULL, NULL));
    ESP_ERROR_CHECK(esp_event_handler_instance_register(IP_EVENT, IP_EVENT_STA_GOT_IP, &event_handler, NULL, NULL));

    wifi_config_t wifi_config = {
        .sta = {
            .ssid = WIFI_SSID,
            .password = WIFI_PASS,
        },
    };

    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));
    ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_STA, &wifi_config));
    ESP_ERROR_CHECK(esp_wifi_set_bandwidth(WIFI_IF_STA, WIFI_BW_HT20));
    ESP_ERROR_CHECK(esp_wifi_start());
    ESP_ERROR_CHECK(esp_wifi_set_ps(WIFI_PS_NONE));

    xTaskCreate(udp_keepalive_task, "udp_rx_keepalive", 4096, NULL, 5, NULL);
}