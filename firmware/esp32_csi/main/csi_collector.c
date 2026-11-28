#include <stdio.h>
#include <string.h>
#include <math.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/queue.h"
#include "esp_wifi.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "csi_collector.h"
#include "packet_format.h"

static const char *TAG = "heaven_csi";
static QueueHandle_t s_csi_queue = NULL;
static uint32_t s_packet_sequence = 0;

/* Lightweight ISR Callback: strictly non-blocking queue send */
static void wifi_csi_rx_cb(void *ctx, wifi_csi_info_t *info)
{
    if (!info || !info->buf || !s_csi_queue) {
        return;
    }

    heaven_csi_packet_t packet;
    packet.sequence = ++s_packet_sequence;
    packet.timestamp_us = (uint32_t)esp_timer_get_time();
    packet.rssi = info->rx_ctrl.rssi;
    packet.channel = info->rx_ctrl.channel;
    memcpy(packet.mac, info->mac, 6);

    // Number of subcarrier I/Q pairs received (typically 52 or 64)
    uint16_t subcarriers = info->len / 2;
    if (subcarriers > MAX_CSI_SUBCARRIERS) {
        subcarriers = MAX_CSI_SUBCARRIERS;
    }
    packet.subcarrier_count = subcarriers;
    memcpy(packet.csi_raw, info->buf, subcarriers * 2);

    BaseType_t xHigherPriorityTaskWoken = pdFALSE;
    xQueueSendFromISR(s_csi_queue, &packet, &xHigherPriorityTaskWoken);
    if (xHigherPriorityTaskWoken == pdTRUE) {
        portYIELD_FROM_ISR();
    }
}

/* Background processing task: parses I/Q pairs, formats JSONL */
static void csi_processing_task(void *pvParameters)
{
    heaven_csi_packet_t pkt;
    ESP_LOGI(TAG, "CSI FreeRTOS Queue Processing Task started.");

    while (1) {
        if (xQueueReceive(s_csi_queue, &pkt, portMAX_DELAY) == pdTRUE) {
            // Serialize to JSON Lines over serial UART
            printf("{\"device_id\":\"%s\",\"sequence\":%lu,\"timestamp\":%lu,\"rssi\":%d,\"channel\":%d,\"subcarriers_count\":%d,\"amplitudes\":[",
                   HEAVEN_DEVICE_ID, pkt.sequence, pkt.timestamp_us, pkt.rssi, pkt.channel, pkt.subcarrier_count);

            for (int i = 0; i < pkt.subcarrier_count; i++) {
                int8_t real = pkt.csi_raw[i * 2];
                int8_t imag = pkt.csi_raw[i * 2 + 1];
                float amplitude = sqrtf((float)(real * real + imag * imag));
                printf("%.2f%s", amplitude, (i == pkt.subcarrier_count - 1) ? "" : ",");
            }
            printf("],\"source\":\"esp32_csi\"}\n");
            fflush(stdout);
        }
    }
}

esp_err_t csi_collector_init(void)
{
    s_csi_queue = xQueueCreate(CSI_QUEUE_SIZE, sizeof(heaven_csi_packet_t));
    if (!s_csi_queue) {
        ESP_LOGE(TAG, "Failed to create FreeRTOS CSI queue");
        return ESP_ERR_NO_MEM;
    }

    xTaskCreatePinnedToCore(csi_processing_task, "csi_proc", 4096, NULL, 5, NULL, 1);

    wifi_csi_config_t csi_config = {
        .lltf_en = true,
        .htltf_en = true,
        .stbc_htltf2_en = true,
        .ltf_merge_en = true,
        .channel_filter_en = true,
        .manu_scale = false,
        .shift = false
    };

    ESP_ERROR_CHECK(esp_wifi_set_csi_config(&csi_config));
    ESP_ERROR_CHECK(esp_wifi_set_csi_rx_cb(wifi_csi_rx_cb, NULL));
    ESP_ERROR_CHECK(esp_wifi_set_csi(true));

    ESP_LOGI(TAG, "ESP32 Wi-Fi CSI collector armed and listening on 802.11n.");
    return ESP_OK;
}
