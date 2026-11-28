#ifndef PACKET_FORMAT_H
#define PACKET_FORMAT_H

#include <stdint.h>
#include <stdbool.h>

#define HEAVEN_DEVICE_ID "ESP32_HEAVEN_01"
#define MAX_CSI_SUBCARRIERS 64
#define CSI_QUEUE_SIZE 32

typedef struct {
    uint32_t sequence;
    uint32_t timestamp_us;
    int8_t rssi;
    uint8_t channel;
    uint8_t mac[6];
    uint16_t subcarrier_count;
    int8_t csi_raw[MAX_CSI_SUBCARRIERS * 2]; // I/Q pairs
} heaven_csi_packet_t;

#endif // PACKET_FORMAT_H
