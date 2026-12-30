#include "isdt_n8.h"
#include <cstdio>
#include "esphome/core/hal.h"
#include "esphome/core/log.h"

namespace esphome {
namespace isdt_n8 {

static const char *const TAG = "isdt_n8";
static const uint32_t STALE_MS = 10000;

void IsdtN8::loop() {
  uint32_t ms = millis();
  uint8_t b;
  while (this->available() && this->read_byte(&b)) this->link_.feed(b, ms);
}

void IsdtN8::dump_config() { ESP_LOGCONFIG(TAG, "ISDT N8 (listen only)"); }

bool IsdtN8::online() const { return this->link_.frames && millis() - this->link_.last_ms < STALE_MS; }

const ::n8link::Slot *IsdtN8::slot(int number) const {
  const auto &s = this->link_.slots[number - 1];
  return s.seen && millis() - s.received_ms < STALE_MS ? &s : nullptr;
}

const ::n8link::Slot *IsdtN8::cell(int number) const {
  auto *s = this->slot(number);
  return s && s->cell != 4 ? s : nullptr;
}

std::string IsdtN8::state(int number) const {
  auto *s = this->slot(number);
  if (!s) return "no data";
  if (s->cell == 4) return "empty";
  switch (s->state) {
    case 0: return "idle";
    case 3: return "charging";
    case 4:
      switch (s->code) {
        case 3: return "charged (temperature)";
        case 4: return "charged (capacity limit)";
        case 5: return "charged (stagnation)";
        case 8: return "bad cell";
        default: return "charged";
      }
    case 5: return "discharging";
    case 6: return "discharged";
    case 0x0B: return "analyzing";
    case 0x0C: return "analysis done";
    case 0x0D: return "cycling";
    case 0x0E: return "cycle done";
    case 0x0F: return "activating";
    case 0x10: return "activation done";
  }
  char t[20];
  snprintf(t, sizeof t, "unknown (%u)", s->state);
  return t;
}

std::string IsdtN8::verdict(int number, float rated_mah) const {
  auto *s = this->slot(number);
  if (!s) return "no data";
  switch (::n8link::verdict(*s, rated_mah)) {
    case ::n8link::EMPTY: return "empty";
    case ::n8link::MEASURING: return "measuring";
    case ::n8link::SUSPECT: return "suspect";
    case ::n8link::GOOD: return "good";
    case ::n8link::WEAK: return "weak";
    case ::n8link::DISCARD: return "discard";
    default: return "not measured";
  }
}

std::string IsdtN8::chemistry(uint8_t code) {
  switch (code) {
    case 0: return "auto";
    case 1: return "LiHV";
    case 2: return "Li-Ion";
    case 3: return "LiFePO4";
    case 5: return "NiZn";
    case 7: return "Eneloop";
    case 8: return "NiCd";
    case 9: return "NiMH";
  }
  return "unknown (" + std::to_string(code) + ")";
}

std::string IsdtN8::mode() const {
  if (!this->link_.has_settings || !this->online()) return "no data";
  switch (this->link_.mode) {
    case 0: return "charge";
    case 1: return "discharge";
    case 2: return "cycle";
    case 3: return "analyze";
    case 4: return "activate";
    case 5: return "calibration";
  }
  return "unknown (" + std::to_string(this->link_.mode) + ")";
}

}  // namespace isdt_n8
}  // namespace esphome
