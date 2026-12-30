#pragma once
#include <string>
#include "decoder.h"
#include "esphome/components/uart/uart.h"
#include "esphome/core/component.h"

namespace esphome {
namespace isdt_n8 {

// Listen only. This component never transmits to the charger.
class IsdtN8 : public Component, public uart::UARTDevice {
 public:
  void loop() override;
  void dump_config() override;
  float get_setup_priority() const override { return setup_priority::DATA; }

  const ::n8link::Decoder &link() const { return this->link_; }
  bool online() const;
  const ::n8link::Slot *slot(int number) const;  // nullptr = no fresh data
  const ::n8link::Slot *cell(int number) const;  // same, but nullptr also when the slot is empty
  std::string state(int number) const;
  std::string verdict(int number, float rated_mah) const;
  std::string mode() const;
  static std::string chemistry(uint8_t code);

 protected:
  ::n8link::Decoder link_;
};

}  // namespace isdt_n8
}  // namespace esphome
