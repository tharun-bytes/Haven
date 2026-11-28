idf_component_register(
    SRCS "main.c" "csi_collector.c" "wifi_station.c"
    INCLUDE_DIRS "."
    REQUIRES esp_wifi esp_event nvs_flash freertos
)
