# Notion Home Monitoring

Notion monitoring sensors: open/close, leak, smoke, temperature. The integration reads your Notion account in the cloud (there is no local API).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Notion Home Monitoring** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab, enter the **email** and **password** of your Notion account and save. Use **Test the connection** to check them. The refresh interval (60 s minimum, 300 s by default) sets how often the Notion cloud is read. Your credentials are only sent to the Notion cloud.

## Usage

Open the **Discovery** tab: each Notion sensor becomes a device, with one feature per measure: **leak** (1 = water detected), **open** (1 = open) for doors, windows, garage doors and safes, **smoke** (1 = alarm) and **temperature** (°C). The sensors are read-only.

## Scenes and dashboards

- **Triggers**: _Leak detected_, _Smoke alarm_ and _Door or window changed_ (filter on the sensor and on open/closed). Variables: `name`, `state`. One event is fired per change, never on the first read.
- **Action**: _Refresh the sensors_ reads the Notion cloud now (outputs: sensors found, leak and smoke alerts).
- **Widget** _Notion monitoring_: connection, sensor count, leak, smoke and open counters, live temperatures and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-notion-home-monitoring/issues).
